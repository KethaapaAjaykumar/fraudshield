package com.example.fraud;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaConfig {
    @Bean
    public NewTopic transactionsTopic() {
        return TopicBuilder.name(TransactionService.TOPIC).partitions(3).replicas(1).build();
    }
}