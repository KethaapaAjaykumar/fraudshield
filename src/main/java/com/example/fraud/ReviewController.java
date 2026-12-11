package com.example.fraud;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/transactions")
@RequiredArgsConstructor
public class ReviewController {
    private final TransactionRepository repository;

    public record ReviewRequest(@NotNull Transaction.ReviewStatus verdict) {}

    // Flagged transactions waiting for review (newest first)
    @GetMapping("/flagged")
    public List<Transaction> flagged(
            @RequestParam(defaultValue = "UNREVIEWED") Transaction.ReviewStatus review,
            @RequestParam(defaultValue = "50") int limit) {
        var page = PageRequest.of(0, Math.min(limit, 200), Sort.by(Sort.Direction.DESC, "id"));
        return repository.findByStatusAndReviewStatus(Transaction.Status.FLAGGED, review, page)
                .getContent();
    }

    @PostMapping("/{id}/review")
    public Transaction review(@PathVariable Long id,
                              @Valid @RequestBody ReviewRequest req,
                              Authentication auth) {
        if (req.verdict() == Transaction.ReviewStatus.UNREVIEWED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Verdict must be CONFIRMED_FRAUD or FALSE_ALARM");
        }
        Transaction t = repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (t.getStatus() != Transaction.Status.FLAGGED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only flagged transactions can be reviewed");
        }
        t.setReviewStatus(req.verdict());
        t.setReviewedBy(auth.getName());
        t.setReviewedAt(Instant.now());
        return repository.save(t);
    }
}