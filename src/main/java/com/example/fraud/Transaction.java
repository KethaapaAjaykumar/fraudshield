package com.example.fraud;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "transactions")
@Getter @Setter @NoArgsConstructor
public class Transaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private BigDecimal amount;
    private String merchant;
    private String location;
    private String riskReason;
    private Instant createdAt;

    @Enumerated(EnumType.STRING)
    private Status status;

    public enum Status { PENDING, APPROVED, FLAGGED }
}