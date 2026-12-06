package edu.lunar;

import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class LandingController {
    public record RunRequest(String profile, String idempotencyKey) {}
    private final LandingService service;

    public LandingController(LandingService service) {
        this.service = service;
    }

    @GetMapping("/sites")
    public List<LandingService.Site> sites() {
        return service.sites();
    }

    @GetMapping("/rankings")
    public LandingService.Ranking rankings(@RequestParam(name = "profile", defaultValue = "balanced") String profile) {
        return service.rank(profile);
    }

    @PostMapping(value = "/runs", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public String save(@RequestBody RunRequest request) {
        return service.save(request.profile(), request.idempotencyKey());
    }

    @GetMapping(value = "/runs/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public String run(@PathVariable("id") String id) {
        return service.find(id);
    }
}
