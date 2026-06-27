package com.umpire.service;

import com.umpire.entity.LiveScore;
import com.umpire.repository.LiveScoreRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ScoreService {

    private final LiveScoreRepository repo;

    // ── CREATE MATCH — returns 6-char unique code ──────────────
    public String createMatch(String umpireUsername) {
        String code;
        int attempts = 0;
        do {
            code = UUID.randomUUID()
                       .toString()
                       .replace("-", "")
                       .substring(0, 6)
                       .toUpperCase();
            attempts++;
        } while (repo.existsByMatchCode(code) && attempts < 20);

        LiveScore ls = new LiveScore();
        ls.setMatchCode(code);
        ls.setUmpireUsername(umpireUsername);
        ls.setScoreJson("{}");
        repo.save(ls);

        log.info("Match created: code={} by umpire={}", code, umpireUsername);
        return code;
    }

    // ── PUSH SCORE (every ball) ────────────────────────────────
    public boolean pushScore(String code, String umpireUsername, String json) {
        Optional<LiveScore> opt = repo.findByMatchCode(code.toUpperCase());
        if (opt.isEmpty()) return false;

        LiveScore ls = opt.get();
        if (!ls.getUmpireUsername().equals(umpireUsername)) return false;

        ls.setScoreJson(json);
        ls.setUpdatedAt(LocalDateTime.now());
        repo.save(ls);
        return true;
    }

    // ── FINISH MATCH ───────────────────────────────────────────
    public boolean finishMatch(String code, String umpireUsername, String json) {
        Optional<LiveScore> opt = repo.findByMatchCode(code.toUpperCase());
        if (opt.isEmpty()) return false;

        LiveScore ls = opt.get();
        if (!ls.getUmpireUsername().equals(umpireUsername)) return false;

        ls.setScoreJson(json);
        ls.setFinished(true);
        ls.setUpdatedAt(LocalDateTime.now());
        repo.save(ls);

        log.info("Match finished: code={}", code);
        return true;
    }

    // ── GET SCORE (audience) ───────────────────────────────────
    public Optional<LiveScore> getScore(String code) {
        return repo.findByMatchCode(code.toUpperCase());
    }
}
