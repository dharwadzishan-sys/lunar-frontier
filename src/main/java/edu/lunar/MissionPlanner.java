package edu.lunar;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/planner")
public class MissionPlanner {
    public record Rules(String mission, int footprint, int slopeLimit, int minimumTerrain, String preference) {}
    public record Footprint(int size, int cells, int measured, int[] within, Double illumination) {}
    public record Area(String id, double east, double north, double u, double v, List<Footprint> footprints) {}
    public record Survey(String version, double width, double height, List<Area> areas) {}
    public record Candidate(String id, double east, double north, double u, double v, String status,
                            Double terrain, Double illumination, double coverage) {}
    public record Result(Rules rules, String dataset, double width, double height, List<Candidate> candidates) {}
    public record SaveRequest(Rules rules, String candidate, UUID key) {}
    public record Assessment(String id, String createdAt, String selected, Result result) {}

    private final JdbcTemplate database;
    private final ObjectMapper json;
    private final Survey survey;
    private final boolean postgresql;

    public MissionPlanner(JdbcTemplate database, ObjectMapper json,
                          @Value("${lunar.database.postgresql:false}") boolean postgresql) throws IOException {
        this.database = database;
        this.json = json;
        this.postgresql = postgresql;
        try (var input = new ClassPathResource("shackleton-survey.json").getInputStream()) {
            survey = json.readValue(input, Survey.class);
        }
    }

    @PostMapping("/search")
    public Result search(@RequestBody Rules rules) {
        if (rules == null || !("solar".equals(rules.mission()) || "survey".equals(rules.mission()))
                || !List.of(100, 200, 400).contains(rules.footprint())
                || rules.slopeLimit() < 1 || rules.slopeLimit() > 30
                || rules.minimumTerrain() < 1 || rules.minimumTerrain() > 100
                || !("sunlight".equals(rules.preference()) || "terrain".equals(rules.preference()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid mission requirements");
        }
        var order = Comparator.comparingInt((Candidate candidate) -> switch (candidate.status()) {
            case "meets" -> 0;
            case "fails" -> 1;
            default -> 2;
        }).thenComparing(candidate -> "sunlight".equals(rules.preference()) ? candidate.illumination() : candidate.terrain(),
            Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(Candidate::id);
        var candidates = survey.areas().stream().map(area -> evaluate(area, rules)).sorted(order).toList();
        return new Result(rules, survey.version(), survey.width(), survey.height(), candidates);
    }

    private Candidate evaluate(Area area, Rules rules) {
        var footprint = area.footprints().stream().filter(value -> value.size() == rules.footprint()).findFirst().orElseThrow();
        double coverage = 100.0 * footprint.measured() / footprint.cells();
        Double terrain = footprint.measured() == 0 ? null : 100.0 * footprint.within()[rules.slopeLimit()] / footprint.measured();
        String status = footprint.measured() != footprint.cells() ? "unknown"
            : terrain < rules.minimumTerrain() ? "fails" : "meets";
        return new Candidate(area.id(), area.east(), area.north(), area.u(), area.v(), status, terrain,
            footprint.illumination(), coverage);
    }

    @Transactional(rollbackFor = IOException.class)
    @PostMapping(value = "/runs", produces = "application/json")
    public String save(@RequestBody SaveRequest request) throws IOException {
        if (request == null || request.key() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A save key is required");
        }
        Result result = search(request.rules());
        if (result.candidates().stream().noneMatch(candidate -> candidate.id().equals(request.candidate()) && candidate.status().equals("meets"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an area that meets the terrain requirement");
        }
        String id = UUID.randomUUID().toString();
        String snapshot = json.writeValueAsString(new Assessment(id, Instant.now().toString(), request.candidate(), result));
        String insert = postgresql ? """
            INSERT INTO planner_runs (id, request_key, snapshot) VALUES (?, ?, CAST(? AS JSONB))
            ON CONFLICT (request_key) DO NOTHING
            """ : """
            INSERT INTO planner_runs (id, request_key, snapshot) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE id = planner_runs.id
            """;
        database.update(insert, id, request.key().toString(), snapshot);
        String lookup = "SELECT snapshot FROM planner_runs WHERE request_key = ?";
        String stored = database.queryForObject(postgresql ? lookup : lookup + " FOR UPDATE",
            String.class, request.key().toString());
        Assessment previous = json.readValue(stored, Assessment.class);
        if (!previous.selected().equals(request.candidate()) || !previous.result().rules().equals(request.rules())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Save key already used for a different assessment");
        }
        return stored;
    }

    @GetMapping(value = "/runs/{id}", produces = "application/json")
    public String load(@PathVariable("id") UUID id) {
        return database.query("SELECT snapshot FROM planner_runs WHERE id = ?", (row, index) -> row.getString(1), id.toString())
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assessment not found"));
    }
}
