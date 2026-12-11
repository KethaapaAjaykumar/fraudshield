package com.example.fraud;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    long countByUserIdAndCreatedAtAfterAndIdLessThan(Long userId, Instant since, Long id);
    Optional<Transaction> findFirstByUserIdAndIdLessThanOrderByIdDesc(Long userId, Long id);

    @Query("select avg(t.amount) from Transaction t where t.userId = :userId and t.id < :id")
    Double averageAmountBefore(@Param("userId") Long userId, @Param("id") Long id);

    Page<Transaction> findByStatusAndReviewStatus(Transaction.Status status,
                                                  Transaction.ReviewStatus reviewStatus,
                                                  Pageable pageable);
}