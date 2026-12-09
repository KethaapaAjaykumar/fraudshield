package com.example.fraud;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class FraudRuleEngine {
    private static final BigDecimal HIGH_AMOUNT = new BigDecimal("100000");
    private static final int MAX_TXNS_IN_10_MIN = 5;

    private final TransactionRepository repository;

    // Call this BEFORE saving the new transaction
    public List<String> evaluate(Transaction t) {
        List<String> reasons = new ArrayList<>();

        if (t.getAmount().compareTo(HIGH_AMOUNT) > 0) {
            reasons.add("HIGH_AMOUNT");
        }

        Instant tenMinAgo = t.getCreatedAt().minus(10, ChronoUnit.MINUTES);
        if (repository.countByUserIdAndCreatedAtAfter(t.getUserId(), tenMinAgo) >= MAX_TXNS_IN_10_MIN) {
            reasons.add("HIGH_VELOCITY");
        }

        Optional<Transaction> last = repository.findFirstByUserIdOrderByCreatedAtDesc(t.getUserId());
        if (last.isPresent()
                && !last.get().getLocation().equalsIgnoreCase(t.getLocation())
                && last.get().getCreatedAt().isAfter(t.getCreatedAt().minus(30, ChronoUnit.MINUTES))) {
            reasons.add("LOCATION_JUMP");
        }

        return reasons;
    }
}