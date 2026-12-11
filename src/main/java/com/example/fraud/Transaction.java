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
    private String category;
    private String location;
    private String riskReason;
    private Double mlScore;
    private String scoredBy;
    private Instant createdAt;

    @Enumerated(EnumType.STRING)
    private Status status;

    // Analyst review
    @Enumerated(EnumType.STRING)
    private ReviewStatus reviewStatus = ReviewStatus.UNREVIEWED;
    private String reviewedBy;
    private Instant reviewedAt;

    // Snapshot of the features the model saw when this was scored (used for retraining)
    private Integer featHour;
    private Long featCount1h;
    private Long featCount24h;
    private Double featAmtVsAvg;
    private Double featSecsSinceLast;

    public enum Status { PENDING, APPROVED, FLAGGED }
    public enum ReviewStatus { UNREVIEWED, CONFIRMED_FRAUD, FALSE_ALARM }
}