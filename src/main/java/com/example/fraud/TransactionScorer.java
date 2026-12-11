package com.example.fraud;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class TransactionScorer {
    private final TransactionRepository repository;
    private final FraudRuleEngine ruleEngine;
    private final MlFeatureBuilder featureBuilder;
    private final MlClient mlClient;

    @KafkaListener(topics = TransactionService.TOPIC)
    public void score(String transactionId) {
        repository.findById(Long.valueOf(transactionId)).ifPresent(t -> {
            List<String> reasons = new ArrayList<>(ruleEngine.evaluate(t));

            try {
                MlClient.Prediction p = mlClient.predict(featureBuilder.build(t));
                t.setMlScore(p.score());
                t.setScoredBy("ML+RULES");
                if (p.fraud()) {
                    reasons.add("ML_HIGH_RISK");
                }
            } catch (Exception e) {
                // ML service down or slow: carry on with the rules alone
                t.setScoredBy("RULES_ONLY");
                log.warn("ML service unavailable ({}), using rules only", e.getMessage());
            }

            if (reasons.isEmpty()) {
                t.setStatus(Transaction.Status.APPROVED);
            } else {
                t.setStatus(Transaction.Status.FLAGGED);
                t.setRiskReason(String.join(",", reasons));
            }
            repository.save(t);
            log.info("Scored transaction {} -> {} {} (mlScore={}, {})",
                    t.getId(), t.getStatus(), reasons, t.getMlScore(), t.getScoredBy());
        });
    }
}