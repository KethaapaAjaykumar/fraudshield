# FraudShield

FraudShield is a real-time transaction fraud detection demo built with Spring Boot,
Kafka, MySQL, FastAPI, and XGBoost. It accepts transactions, scores them asynchronously,
and lets analysts review flagged cases.

## Architecture

```text
Client -> Spring Boot API -> Kafka -> Transaction scorer
                                   -> MySQL
                                   -> FastAPI/XGBoost
```

- Spring Boot handles authentication, transaction APIs, and analyst reviews.
- Kafka decouples transaction submission from scoring.
- MySQL stores transactions, review decisions, and feature snapshots.
- FastAPI loads the XGBoost model and returns a fraud score.
- The Java scorer falls back to rule-based scoring if the ML service is unavailable.

## Quick start with Docker

Docker Compose starts MySQL, Kafka, the FastAPI model service, and the Spring Boot API.

```powershell
docker compose up --build
```

The services are available at:

- Spring Boot API: `http://localhost:8080`
- ML service: `http://localhost:8000`
- Kafka: `localhost:9092`

The compose file uses demo-only defaults for `DB_PASSWORD` and `JWT_SECRET`.
To override them, copy `.env.example` to `.env` and edit the values.

## Create the demo analyst

The first registered user becomes an administrator. Register and log in:

```powershell
$register = Invoke-RestMethod -Method Post `
  -Uri http://localhost:8080/auth/register `
  -ContentType "application/json" `
  -Body '{"username":"admin","password":"secret123"}'

$login = Invoke-RestMethod -Method Post `
  -Uri http://localhost:8080/auth/login `
  -ContentType "application/json" `
  -Body '{"username":"admin","password":"secret123"}'

$headers = @{ Authorization = "Bearer $($login.token)" }
```

Submit a transaction:

```powershell
Invoke-RestMethod -Method Post `
  -Uri http://localhost:8080/transactions `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{"userId":1001,"amount":250000,"merchant":"Amazon","category":"shopping_net","location":"Delhi"}'
```

The Kafka consumer scores it asynchronously. The `HIGH_AMOUNT` rule marks it flagged.

## Analyst review API

List unreviewed flagged transactions:

```powershell
Invoke-RestMethod -Uri "http://localhost:8080/transactions/flagged?limit=50" `
  -Headers $headers
```

Submit a review:

```powershell
Invoke-RestMethod -Method Post `
  -Uri http://localhost:8080/transactions/1/review `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{"verdict":"CONFIRMED_FRAUD"}'
```

Valid verdicts are `CONFIRMED_FRAUD` and `FALSE_ALARM`.

## Run tests

The tests cover the analyst review workflow and validation rules.

```powershell
$env:JAVA_HOME='C:\Users\ajayk\AppData\Local\jdks\jdk-21.0.10'
$env:Path="$env:JAVA_HOME\bin;$env:Path"
.\mvnw.cmd test
```

## Load test

Install the load-test dependency and run a concurrent test:

```powershell
python -m pip install -r load-test\requirements.txt
python load-test\load_test.py --requests 500 --concurrency 20
```

The script authenticates, registers the demo admin if needed, sends transactions,
and reports success count, failures, throughput, average latency, and p95 latency.

## Retraining

The retraining script reads analyst decisions and saved feature snapshots from MySQL,
combines them with the original training data, trains a candidate model, and compares
its test PR-AUC with the current model. It replaces the current model only when the
candidate performs better.

```powershell
$env:DB_PASSWORD='your-db-password'
Set-Location ml
.\.venv\Scripts\python.exe retrain.py
```

The script writes candidate files as `fraud_model_v2.json` and `meta_v2.json`.
The current model is replaced only after the comparison succeeds.

## Model evidence and limitations

The XGBoost model was trained on a simulated Sparkov credit-card dataset.
The measured time-based holdout result was:

- Test PR-AUC: `0.8629`
- Recall at the validation-selected threshold: about `90%`
- The test precision was lower than validation precision because the test period had
  fewer frauds.

The generator's transactions are synthetic and do not represent real fraud. The
retraining pipeline demonstrates the feedback loop, but its result is not evidence
of improved real-world fraud detection.

The dataset is US-cardholder oriented, while the demo application uses Indian cities
and rupee amounts. A real deployment would need local labeled data and retraining.

## Local Java run

For local development with MySQL and Kafka running on the host:

```powershell
$env:DB_PASSWORD='your-db-password'
$env:JWT_SECRET='your-long-random-secret'
.\run.ps1
```

## Hosted deployment

The repository includes a Render Blueprint at `render.yaml`. It creates the
Spring Boot API, FastAPI ML service, and static frontend. MySQL and Kafka remain
external services because the free Render Blueprint does not include managed
MySQL or Kafka.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the required environment variables,
external-service setup, and production checklist.

The demo compose configuration is intended for local demonstration, not production.
Before a public deployment, use managed secrets, TLS, a non-root database account,
network restrictions, monitoring, backups, and a production-grade Kafka setup.
