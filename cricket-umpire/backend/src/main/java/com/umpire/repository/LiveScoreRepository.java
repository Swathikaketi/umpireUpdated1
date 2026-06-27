package com.umpire.repository;

import com.umpire.entity.LiveScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface LiveScoreRepository extends JpaRepository<LiveScore, Long> {
    Optional<LiveScore> findByMatchCode(String matchCode);
    boolean existsByMatchCode(String matchCode);
}
