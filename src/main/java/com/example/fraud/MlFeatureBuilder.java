package com.example.fraud;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class MlFeatureBuilder {
    private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private final TransactionRepository repository;

    // Only earlier transactions (lower id) count, so the transaction never sees itself
    public Map<String, Object> build(Transaction t) {
        Instant now = t.getCreatedAt();

        long count1h = repository.countByUserIdAndCreatedAtAfterAndIdLessThan(
                t.getUserId(), now.minus(Duration.ofHours(1)), t.getId());
        long count24h = repository.countByUserIdAndCreatedAtAfterAndIdLessThan(
                t.getUserId(), now.minus(Duration.ofHours(24)), t.getId());

        Double avg = repository.averageAmountBefore(t.getUserId(), t.getId());
        double amt = t.getAmount().doubleValue();
        double amtVsAvg = (avg == null || avg == 0) ? 1.0 : amt / avg;

        Optional<Transaction> last =
                repository.findFirstByUserIdAndIdLessThanOrderByIdDesc(t.getUserId(), t.getId());
        Double secsSinceLast = last
                .map(l -> (double) Duration.between(l.getCreatedAt(), now).toSeconds())
                .orElse(null);   // null for a card's first transaction

        Map<String, Object> f = new HashMap<>();
        f.put("amt", amt);
        f.put("hour", now.atZone(ZONE).getHour());
        f.put("category", t.getCategory());
        f.put("txn_count_1h", count1h);
        f.put("txn_count_24h", count24h);
        f.put("amt_vs_avg", amtVsAvg);
        f.put("secs_since_last", secsSinceLast);
        return f;
    }
}