package com.umpire.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

/**
 * One row per cricket match.
 * matchCode  — 6-char uppercase code the umpire shares with the audience
 * scoreJson  — full serialised match snapshot (batting, bowling, score, overs...)
 * finished   — set true when umpire ends innings
 */
@Entity
@Table(name = "live_scores")
@Data
@NoArgsConstructor
public class LiveScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 6-char code, e.g. "ABX7K2" — shared with audience */
    @Column(unique = true, nullable = false, length = 6)
    private String matchCode;

    @Column(nullable = false, length = 50)
    private String umpireUsername;

    /** Full JSON snapshot of the match state, updated on every ball */
    @Column(columnDefinition = "LONGTEXT")
    private String scoreJson = "{}";

    private boolean finished = false;

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
