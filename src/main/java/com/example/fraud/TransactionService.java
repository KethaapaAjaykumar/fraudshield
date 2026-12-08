package com.example.fraud;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class TransactionService {
    private final TransactionRepository repository;

    public Transaction create(TransactionRequest request) {
        Transaction t = new Transaction();
        // t.setUserId(request.userId());
        // t.setAmount(request.amount());
        // t.setMerchant(request.merchant());
        // t.setLocation(request.location());
        t.setUserId(request.getUserId());
t.setAmount(request.getAmount());
t.setMerchant(request.getMerchant());
t.setLocation(request.getLocation());
        t.setCreatedAt(Instant.now());
        t.setStatus(Transaction.Status.PENDING);
        return repository.save(t);
    }

    public Transaction get(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
    }
}