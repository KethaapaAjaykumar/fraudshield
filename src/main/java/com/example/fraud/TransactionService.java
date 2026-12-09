package com.example.fraud;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TransactionService {
    private final TransactionRepository repository;
    private final FraudRuleEngine ruleEngine;

    public Transaction create(TransactionRequest request) {
        Transaction t = new Transaction();
        t.setUserId(request.getUserId());
        t.setAmount(request.getAmount());
        t.setMerchant(request.getMerchant());
        t.setLocation(request.getLocation());
        t.setCreatedAt(Instant.now());

        List<String> reasons = ruleEngine.evaluate(t);
        if (reasons.isEmpty()) {
            t.setStatus(Transaction.Status.APPROVED);
        } else {
            t.setStatus(Transaction.Status.FLAGGED);
            t.setRiskReason(String.join(",", reasons));
        }
        return repository.save(t);
    }

    public Transaction get(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
    }
}