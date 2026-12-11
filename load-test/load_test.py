import argparse
import random
import statistics
import time
from concurrent.futures import ThreadPoolExecutor

import requests


def authenticate(base_url, username, password):
    login = requests.post(
        f"{base_url}/auth/login",
        json={"username": username, "password": password},
        timeout=10,
    )
    if login.status_code == 401:
        requests.post(
            f"{base_url}/auth/register",
            json={"username": username, "password": password},
            timeout=10,
        ).raise_for_status()
        login = requests.post(
            f"{base_url}/auth/login",
            json={"username": username, "password": password},
            timeout=10,
        )
    login.raise_for_status()
    return login.json()["token"]


def send_transaction(base_url, headers):
    body = {
        "userId": random.randint(1000, 5000),
        "amount": round(random.uniform(10, 500), 2),
        "merchant": random.choice(["Amazon", "Zomato", "Uber", "Flipkart"]),
        "category": random.choice([
            "entertainment",
            "food_dining",
            "gas_transport",
            "grocery_net",
            "health_fitness",
            "shopping_net",
            "travel",
        ]),
        "location": random.choice(["Delhi", "Mumbai", "Bangalore", "Chennai"]),
    }
    started = time.perf_counter()
    response = requests.post(
        f"{base_url}/transactions",
        headers=headers,
        json=body,
        timeout=10,
    )
    elapsed = time.perf_counter() - started
    response.raise_for_status()
    return elapsed


def percentile(values, fraction):
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, round((len(ordered) - 1) * fraction))
    return ordered[index]


def main():
    parser = argparse.ArgumentParser(description="Load test the FraudShield API")
    parser.add_argument("--url", default="http://localhost:8080")
    parser.add_argument("--requests", type=int, default=500)
    parser.add_argument("--concurrency", type=int, default=20)
    parser.add_argument("--username", default="admin")
    parser.add_argument("--password", default="secret123")
    args = parser.parse_args()

    token = authenticate(args.url, args.username, args.password)
    headers = {"Authorization": f"Bearer {token}"}
    latencies = []
    failures = 0

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.concurrency) as executor:
        futures = [
            executor.submit(send_transaction, args.url, headers)
            for _ in range(args.requests)
        ]
        for future in futures:
            try:
                latencies.append(future.result())
            except Exception:
                failures += 1
    elapsed = time.perf_counter() - started
    successes = len(latencies)

    print(f"Requests: {args.requests}")
    print(f"Successes: {successes}")
    print(f"Failures: {failures}")
    print(f"Elapsed: {elapsed:.2f}s")
    print(f"Requests/sec: {args.requests / elapsed:.2f}")
    print(f"Average latency: {statistics.mean(latencies):.4f}s")
    print(f"p95 latency: {percentile(latencies, 0.95):.4f}s")

    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
