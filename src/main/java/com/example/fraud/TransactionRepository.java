package com.example.fraud;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    long countByUserIdAndCreatedAtAfter(Long userId, Instant since);
    Optional<Transaction> findFirstByUserIdOrderByCreatedAtDesc(Long userId);
}