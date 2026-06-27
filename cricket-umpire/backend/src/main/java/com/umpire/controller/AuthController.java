package com.umpire.controller;

import com.umpire.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthService authService;

    // POST /auth/register   { "username":"...", "password":"...", "displayName":"..." }
    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@RequestBody Map<String, String> body) {
        String result = authService.register(
            body.get("username"),
            body.get("password"),
            body.getOrDefault("displayName", "")
        );
        return toResponse(result);
    }

    // POST /auth/login   { "username":"...", "password":"..." }
    @PostMapping("/login")
    public ResponseEntity<Map<String, String>> login(@RequestBody Map<String, String> body) {
        String result = authService.login(body.get("username"), body.get("password"));
        return toResponse(result);
    }

    // ── helper: "STATUS:message" → JSON ───────────────────────
    private ResponseEntity<Map<String, String>> toResponse(String result) {
        String[] parts  = result.split(":", 2);
        String   status = parts[0];
        String   msg    = parts.length > 1 ? parts[1] : result;
        if ("SUCCESS".equals(status))
            return ResponseEntity.ok(Map.of("status", status, "message", msg));
        return ResponseEntity.badRequest()
            .body(Map.of("status", status, "message", msg));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleEx(Exception ex) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(Map.of("status", "ERROR", "message", ex.getMessage()));
    }
}
