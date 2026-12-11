# Deployment Guide

FraudShield is deployment-ready for a Render Blueprint, with external MySQL and
Kafka-compatible services.

## What is deployed

The root `render.yaml` creates:

- `fraudshield-app`: Spring Boot API
- `fraudshield-ml`: FastAPI/XGBoost service
- `fraudshield-front`: static HTML/CSS/JavaScript frontend

MySQL and Kafka are intentionally external because a single free Render Blueprint
does not provide a free managed MySQL or Kafka cluster.

## Required external services

### MySQL

Use a managed MySQL provider that gives:

- A public JDBC URL
- Username and password
- Network access from Render

The JDBC URL should look like:

```text
jdbc:mysql://host:3306/fraud_db?createDatabaseIfNotExist=true
```

### Kafka-compatible stream

Use a managed Kafka-compatible provider with a public bootstrap server.
The provider must allow the Spring Boot service to create the
`transactions.created` topic.

The app uses `SPRING_KAFKA_BOOTSTRAP_SERVERS` and supports SASL credentials only
if your provider's Kafka client configuration is supplied through Spring
properties. Add provider-specific environment variables before production use.

## Render setup

1. Push this repository to GitHub.
2. In Render, create a Blueprint from the repository.
3. Select `render.yaml`.
4. Enter:
   - `SPRING_DATASOURCE_URL`
   - `SPRING_DATASOURCE_USERNAME`
   - `SPRING_DATASOURCE_PASSWORD`
   - `SPRING_KAFKA_BOOTSTRAP_SERVERS`
   - `KAFKA_SASL_JAAS_CONFIG`
   - `KAFKA_SSL_TRUSTSTORE_LOCATION=/etc/secrets/aiven-ca.pem`
   - `KAFKA_SSL_TRUSTSTORE_TYPE=PEM`
5. Deploy the Blueprint.

Render creates a secure `JWT_SECRET` automatically.

The app health check is `/actuator/health`; the ML health check is `/health`.

The Blueprint uses `SASL_SSL`, `SCRAM-SHA-256`, and a `PEM` truststore for Kafka.
Replace the JAAS value with the credential string provided by your
Kafka-compatible service and upload the CA certificate as the Render secret file
`/etc/secrets/aiven-ca.pem`. For local Docker Compose, the application properties
fall back to `PLAINTEXT`.

## Frontend API URL

The frontend uses `http://localhost:8080` on localhost. On a hosted domain it
uses `https://fraudshield-app-0z3q.onrender.com`.

If the Render app has a different hostname, edit:

```text
front end/config.js
```

Update `CORS_ALLOWED_ORIGINS` in the Render app environment to include the exact
frontend origin.

## Production checklist

Before accepting real users:

- Replace demo passwords and JWT secrets.
- Use a non-root database account.
- Enable TLS for MySQL and Kafka.
- Configure Kafka SASL/TLS authentication.
- Restrict CORS to the exact frontend origin.
- Add database backups and monitoring.
- Use paid Render instances if the app must stay warm.
- Add rate limiting and stronger account provisioning.

The free Render plan spins web services down after inactivity and is intended for
demo or hobby use, not production availability.
