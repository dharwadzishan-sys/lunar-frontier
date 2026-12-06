package edu.lunar;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LandingService {
    private static final int MISSION_ID = 1;
    private static final int MODEL_VERSION = 1;

    public record Site(String code, String name, String area, int crater, int slope,
                       int sunlight, int roughness, int x, int y) {}
    public record Weights(int crater, int slope, int sunlight, int roughness) {}
    public record RankedSite(Site site, int score, String risk) {}
    public record Ranking(String profile, Weights weights, List<RankedSite> sites,
                          String recommendedSiteCode) {}
    public record SavedRun(String id, int modelVersion, String createdAt, Ranking ranking) {}

    private final JdbcTemplate database;
    private final ObjectMapper json;
    private final boolean postgresql;

    public LandingService(JdbcTemplate database, ObjectMapper json,
                          @Value("${lunar.database.postgresql:false}") boolean postgresql) {
        this.database = database;
        this.json = json;
        this.postgresql = postgresql;
    }

    public List<Site> sites() {
        return database.query("""
            SELECT code, name, area, crater, slope, sunlight, roughness, x, y
            FROM sites WHERE mission_id = ? ORDER BY code
            """, (row, index) -> new Site(row.getString("code"), row.getString("name"),
                row.getString("area"), row.getInt("crater"), row.getInt("slope"),
                row.getInt("sunlight"), row.getInt("roughness"), row.getInt("x"), row.getInt("y")),
            MISSION_ID);
    }

    public Ranking rank(String profile) {
        Weights weights = switch (profile == null ? "" : profile) {
            case "balanced" -> new Weights(35, 30, 25, 10);
            case "power" -> new Weights(15, 15, 60, 10);
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown profile");
        };
        List<RankedSite> ranked = sites().stream().map(site -> {
            int total = (100 - site.crater()) * weights.crater()
                + (100 - site.slope()) * weights.slope()
                + site.sunlight() * weights.sunlight()
                + (100 - site.roughness()) * weights.roughness();
            int score = (total + 50) / 100;
            String risk = score >= 85 ? "SAFE" : score >= 65 ? "MODERATE" : "HIGH RISK";
            return new RankedSite(site, score, risk);
        }).sorted(Comparator.comparingInt(RankedSite::score).reversed()
            .thenComparing(entry -> entry.site().code())).toList();
        String recommended = ranked.isEmpty() ? null : ranked.get(0).site().code();
        return new Ranking(profile, weights, ranked, recommended);
    }

    @Transactional
    public String save(String profile, String key) {
        String canonicalKey;
        try {
            canonicalKey = UUID.fromString(key).toString();
            if (!canonicalKey.equals(key)) throw new IllegalArgumentException();
        } catch (IllegalArgumentException | NullPointerException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A canonical UUID key is required");
        }

        Ranking ranking = rank(profile);
        if (ranking.sites().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No sites are available");
        }
        String id = UUID.randomUUID().toString();
        String createdAt = Instant.now().toString();
        String snapshot;
        try {
            snapshot = json.writeValueAsString(new SavedRun(id, MODEL_VERSION, createdAt, ranking));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Could not serialize analysis", exception);
        }

        String insert = postgresql ? """
            INSERT INTO analysis_runs (id, mission_id, idempotency_key, profile, model_version, created_at, snapshot)
            VALUES (?, ?, ?, ?, ?, ?, CAST(? AS JSONB))
            ON CONFLICT (idempotency_key) DO NOTHING
            """ : """
            INSERT INTO analysis_runs (id, mission_id, idempotency_key, profile, model_version, created_at, snapshot)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE id = analysis_runs.id
            """;
        database.update(insert, id, MISSION_ID, canonicalKey, profile, MODEL_VERSION, createdAt, snapshot);
        String lookup = "SELECT profile, snapshot FROM analysis_runs WHERE idempotency_key = ?";
        return database.queryForObject(postgresql ? lookup : lookup + " FOR UPDATE", (row, index) -> {
                if (!profile.equals(row.getString("profile"))) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Key already used with a different profile");
                }
                return row.getString("snapshot");
            }, canonicalKey);
    }

    public String find(String id) {
        return database.query("SELECT snapshot FROM analysis_runs WHERE id = ?",
            (row, index) -> row.getString("snapshot"), id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Run not found"));
    }
}
