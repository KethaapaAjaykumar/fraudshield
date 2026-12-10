import random
import sys
import time

import requests

BASE = "http://localhost:8080"
CITIES = ["Delhi", "Mumbai", "Bangalore", "Chennai", "Kolkata", "Pune"]
MERCHANTS = ["Amazon", "Zomato", "Uber", "Flipkart", "Swiggy", "BigBasket", "IRCTC"]

# How many events to send. Override with: python generate\generate.py 500
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200

token = requests.post(
    f"{BASE}/auth/login",
    json={"username": "admin", "password": "secret123"},
).json()["token"]
headers = {"Authorization": f"Bearer {token}"}


def home_city(user_id):
    # Each user always shops from the same home city
    return CITIES[user_id % len(CITIES)]


def send(user_id, amount, merchant, city):
    r = requests.post(
        f"{BASE}/transactions",
        headers=headers,
        json={
            "userId": user_id,
            "amount": amount,
            "merchant": merchant,
            "location": city,
        },
    )
    r.raise_for_status()


for i in range(N):
    user = random.randint(1000, 5000)  # many users, so velocity rarely triggers by accident
    roll = random.random()

    if roll < 0.90:
        # Normal: small amount, home city
        send(user, round(random.uniform(50, 5000), 2),
             random.choice(MERCHANTS), home_city(user))
    elif roll < 0.95:
        # Suspicious: very large amount
        send(user, round(random.uniform(100000, 500000), 2),
             random.choice(MERCHANTS), home_city(user))
    else:
        # Suspicious: burst of 7 quick transactions
        for _ in range(7):
            send(user, round(random.uniform(10, 300), 2),
                 random.choice(MERCHANTS), home_city(user))

    time.sleep(0.1)
    if (i + 1) % 50 == 0:
        print(f"sent {i + 1} events")

print("done")