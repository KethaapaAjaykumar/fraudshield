package com.example.fraud;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class TransactionService {
    public static final String TOPIC = "transactions.created";

    private final TransactionRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public Transaction create(TransactionRequest request) {
        Transaction t = new Transaction();
        t.setUserId(request.getUserId());
        t.setAmount(request.getAmount());
        t.setMerchant(request.getMerchant());
        t.setCategory(request.getCategory());
        t.setLocation(request.getLocation());
        t.setCreatedAt(Instant.now());
        t.setStatus(Transaction.Status.PENDING);
        Transaction saved = repository.save(t);

        // Key = userId, so one user's transactions stay in order on one partition
        kafkaTemplate.send(TOPIC, String.valueOf(saved.getUserId()), String.valueOf(saved.getId()));
        return saved;
    }

    public Transaction get(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
    }
}