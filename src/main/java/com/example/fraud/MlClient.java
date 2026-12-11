package com.example.fraud;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

@Component
public class MlClient {
    private final RestClient client;

    public MlClient(@Value("${ml.service.url}") String baseUrl) {
        HttpClient http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofMillis(500))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofMillis(1000));   // never wait long for the model
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public record Prediction(double score, boolean fraud) {}

    @SuppressWarnings("unchecked")
    public Prediction predict(Map<String, Object> features) {
        Map<String, Object> body = client.post()
                .uri("/predict")
                .contentType(MediaType.APPLICATION_JSON)
                .body(features)
                .retrieve()
                .body(Map.class);
        return new Prediction(
                ((Number) body.get("score")).doubleValue(),
                (Boolean) body.get("is_fraud"));
    }
}