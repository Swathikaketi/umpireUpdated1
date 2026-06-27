package com.umpire.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.umpire.entity.LiveScore;
import com.umpire.service.ScoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/score")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ScoreController {

    private final ScoreService scoreService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * POST /score/create
     * Body: { "username": "sai" }
     * Returns: { "status":"OK", "matchCode":"ABX7K2" }
     */
    @PostMapping("/create")
    public ResponseEntity<Map<String, String>> create(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        if (username == null || username.isBlank())
            return ResponseEntity.badRequest()
                .body(Map.of("status", "ERROR", "message", "username required"));

        String code = scoreService.createMatch(username.trim().toLowerCase());
        return ResponseEntity.ok(Map.of("status", "OK", "matchCode", code));
    }

    /**
     * POST /score/push
     * Body: { "matchCode":"ABX7K2", "username":"sai", "state":{...} }
     * Umpire calls this on every ball.
     */
    @PostMapping("/push")
    public ResponseEntity<Map<String, String>> push(@RequestBody Map<String, Object> body) {
        String code     = (String) body.get("matchCode");
        String username = (String) body.get("username");
        Object state    = body.get("state");
        if (code == null || username == null || state == null)
            return ResponseEntity.badRequest()
                .body(Map.of("status", "ERROR", "message", "matchCode, username, state required"));

        try {
            String json = objectMapper.writeValueAsString(state);
            boolean ok = scoreService.pushScore(code, username.trim().toLowerCase(), json);
            return ok
                ? ResponseEntity.ok(Map.of("status", "OK"))
                : ResponseEntity.badRequest()
                    .body(Map.of("status", "ERROR", "message", "Match not found or wrong umpire"));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(Map.of("status", "ERROR", "message", "Invalid state"));
        }
    }

    /**
     * POST /score/finish
     * Same body as push — marks the match as finished.
     */
    @PostMapping("/finish")
    public ResponseEntity<Map<String, String>> finish(@RequestBody Map<String, Object> body) {
        String code     = (String) body.get("matchCode");
        String username = (String) body.get("username");
        Object state    = body.get("state");
        if (code == null || username == null || state == null)
            return ResponseEntity.badRequest()
                .body(Map.of("status", "ERROR", "message", "matchCode, username, state required"));

        try {
            String json = objectMapper.writeValueAsString(state);
            boolean ok = scoreService.finishMatch(code, username.trim().toLowerCase(), json);
            return ok
                ? ResponseEntity.ok(Map.of("status", "OK"))
                : ResponseEntity.badRequest()
                    .body(Map.of("status", "ERROR", "message", "Match not found or wrong umpire"));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                .body(Map.of("status", "ERROR", "message", "Invalid state"));
        }
    }

    /**
     * GET /score/live/{code}
     * Audience polls every 3 s to get the latest score.
     * Returns: { matchCode, state (JSON string), finished, updatedAt }
     */
    @GetMapping("/live/{code}")
    public ResponseEntity<?> live(@PathVariable String code) {
        Optional<LiveScore> opt = scoreService.getScore(code.toUpperCase());
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        LiveScore ls = opt.get();
        return ResponseEntity.ok(Map.of(
            "matchCode",  ls.getMatchCode(),
            "state",      ls.getScoreJson(),
            "finished",   ls.isFinished(),
            "updatedAt",  ls.getUpdatedAt().toString()
        ));
    }
}
