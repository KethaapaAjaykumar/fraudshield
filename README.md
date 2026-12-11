# FraudShield

<p align="center">
  <strong>Real-time transaction fraud detection with Java, Kafka, XGBoost, and a classic analyst dashboard.</strong>
</p>

<p align="center">
  <a href="https://fraudshield-front.onrender.com">
    <img src="https://img.shields.io/badge/Live%20Frontend-Open%20Dashboard-d4a84f?style=for-the-badge" alt="Open live frontend">
  </a>
  <a href="https://fraudshield-app-0z3q.onrender.com/actuator/health">
    <img src="https://img.shields.io/badge/API%20Health-Check%20Status-3e7460?style=for-the-badge" alt="Check API health">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white" alt="Java 21">
  <img src="https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white" alt="Spring Boot">
  <img src="https://img.shields.io/badge/Kafka-4.4-231F20?logo=apachekafka&logoColor=white" alt="Kafka">
  <img src="https://img.shields.io/badge/MySQL-TiDB%20Cloud-4479A1?logo=mysql&logoColor=white" alt="MySQL-compatible TiDB">
  <img src="https://img.shields.io/badge/FastAPI-ML-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/XGBoost-Model-FF6600" alt="XGBoost">
</p>

---

## Live demo

| Service | URL |
|---|---|
| Analyst dashboard | [https://fraudshield-front.onrender.com](https://fraudshield-front.onrender.com) |
| Spring Boot API | [https://fraudshield-app-0z3q.onrender.com](https://fraudshield-app-0z3q.onrender.com) |
| API health | [https://fraudshield-app-0z3q.onrender.com/actuator/health](https://fraudshield-app-0z3q.onrender.com/actuator/health) |

> The hosted services run on Render's free tier. They may take up to a minute to
> wake after inactivity.

## What FraudShield does

FraudShield accepts transaction requests, publishes them to Kafka, and scores them
asynchronously with:

- A rule engine for obvious risks
- An XGBoost model served through FastAPI
- A rules-only fallback if the ML service is unavailable

Analysts can review flagged cases, confirm fraud, mark false alarms, and send
those decisions back into the retraining pipeline.

## Key features

- JWT authentication with `ADMIN` and `ANALYST` roles
- Role-based API authorization
- Kafka transaction producer and background consumer
- Rule-based fraud checks
- XGBoost fraud scoring through FastAPI
- Saved model feature snapshots for retraining
- Analyst review API with recorded reviewer and timestamp
- Feedback-driven candidate model comparison
- Classic, responsive HTML/CSS/JavaScript analyst dashboard
- Docker Compose for a complete local stack
- Render Blueprint for hosted deployment

## Architecture

```text
Analyst Dashboard
       |
       | HTTPS + JWT
       v
Spring Boot API ----------> MySQL / TiDB
       |
       | Kafka event
       v
Transaction Scorer --------> FastAPI / XGBoost
       |
       | Rules + ML result
       v
Transaction status and feature snapshot
```

### Request flow

1. A user submits a transaction to the Spring Boot API.
2. The transaction is saved and published to the `transactions.created` topic.
3. The Kafka consumer loads the transaction and builds model features.
4. The scorer calls the FastAPI ML service.
5. Rules and ML evidence are combined.
6. The transaction becomes `APPROVED` or `FLAGGED`.
7. Analysts review flagged cases and record a verdict.

## Technology stack

| Area | Technology |
|---|---|
| Backend | Java 21, Spring Boot 4.2, Spring Security, Spring Data JPA |
| Streaming | Apache Kafka |
| Database | MySQL-compatible TiDB Cloud |
| ML service | Python, FastAPI, XGBoost |
| Frontend | HTML, CSS, JavaScript |
| Deployment | Docker, Docker Compose, Render |
| Authentication | JWT |

## Frontend

The analyst dashboard lives in the separate [`front end/`](front%20end/) folder.

It includes:

- Login and account creation
- Awaiting-review transaction list
- ML score and risk evidence
- Confirm-fraud and false-alarm actions
- Confirmed-fraud and false-alarm views
- Responsive classic editorial design

To run it locally:

```powershell
python -m http.server 5500 --directory "front end"
```

Open `http://localhost:5500`.

## Run locally with Docker

The Docker Compose stack starts MySQL, Kafka, FastAPI, and Spring Boot.

```powershell
docker compose up --build
```

Local endpoints:

| Service | URL |
|---|---|
| Frontend | `http://localhost:5500` |
| Spring Boot API | `http://localhost:8080` |
| API health | `http://localhost:8080/actuator/health` |
| ML service | `http://localhost:8000` |
| ML health | `http://localhost:8000/health` |

The Compose file uses demo-only defaults. Copy `.env.example` to `.env` before
changing secrets.

## Authentication and authorization

The first registered user becomes `ADMIN`. Later registrations become `ANALYST`.

The frontend stores the JWT in `sessionStorage`, and protected requests send:

```http
Authorization: Bearer <jwt-token>
```

Spring Security enforces permissions on the backend:

- `/auth/**` — public
- `POST /transactions` — `ADMIN` or `ANALYST`
- `GET /transactions/**` — `ADMIN` or `ANALYST`
- `POST /transactions/*/review` — `ADMIN` or `ANALYST`
- Other routes — `ADMIN`

## API examples

### Register

```powershell
Invoke-RestMethod -Method Post `
  -Uri "https://fraudshield-app-0z3q.onrender.com/auth/register" `
  -ContentType "application/json" `
  -Body '{"username":"analyst1","password":"secret123"}'
```

### Login

```powershell
$login = Invoke-RestMethod -Method Post `
  -Uri "https://fraudshield-app-0z3q.onrender.com/auth/login" `
  -ContentType "application/json" `
  -Body '{"username":"analyst1","password":"secret123"}'

$headers = @{ Authorization = "Bearer $($login.token)" }
```

### Submit a transaction

```powershell
Invoke-RestMethod -Method Post `
  -Uri "https://fraudshield-app-0z3q.onrender.com/transactions" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{"userId":1001,"amount":250000,"merchant":"Amazon","category":"shopping_net","location":"Delhi"}'
```

### Review a flagged transaction

```powershell
Invoke-RestMethod -Method Post `
  -Uri "https://fraudshield-app-0z3q.onrender.com/transactions/1/review" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{"verdict":"CONFIRMED_FRAUD"}'
```

Valid verdicts are `CONFIRMED_FRAUD` and `FALSE_ALARM`.

## ML model

The model was trained on the simulated Sparkov credit-card dataset using
time-based validation and holdout splits.

| Metric | Result |
|---|---:|
| Validation PR-AUC | `0.9026` |
| Test PR-AUC | `0.8629` |
| Test recall at validation threshold | `0.898` |
| Test precision at validation threshold | `0.503` |
| Test F1 | `0.645` |

The validation-selected threshold is `0.3390886187553406` in the original model.
The current retrained model uses `0.3438475728034973`.

> The dataset is simulated and US-cardholder oriented. These results are
> portfolio evidence, not proof of real-world fraud detection performance.

## Feedback loop

The retraining script:

1. Reads `CONFIRMED_FRAUD` and `FALSE_ALARM` decisions from MySQL.
2. Uses the feature snapshot saved at scoring time.
3. Combines reviewed cases with the original training data.
4. Trains a candidate XGBoost model.
5. Compares candidate and current test PR-AUC.
6. Replaces the current model only if the candidate is better.

Run it from the `ml` directory:

```powershell
$env:DB_PASSWORD='your-db-password'
Set-Location ml
.\.venv\Scripts\python.exe retrain.py
```

## Tests and load testing

Run backend tests:

```powershell
.\mvnw.cmd test
```

Run the concurrent API load test:

```powershell
python -m pip install -r load-test\requirements.txt
python load-test\load_test.py --requests 500 --concurrency 20
```

The load test reports success count, failures, throughput, average latency, and
p95 latency.

## Deployment

The repository includes a [`render.yaml`](render.yaml) Blueprint for:

- Spring Boot API
- FastAPI ML service
- Static frontend

MySQL and Kafka are external managed services. See
[DEPLOYMENT.md](DEPLOYMENT.md) for environment variables and setup steps.

## Project limitations

- The free Render tier spins down after inactivity.
- The demo uses synthetic transaction data.
- The ML model was trained on US cardholder data, not Indian transaction data.
- Kafka and MySQL are external services for the hosted deployment.
- The current account registration flow is designed for a demo, not production
  identity provisioning.

## License

This project is available for learning and portfolio use.
