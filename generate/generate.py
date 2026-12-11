import random
import sys
import time

import requests

BASE = "http://localhost:8080"
CITIES = ["Delhi", "Mumbai", "Bangalore", "Chennai", "Kolkata", "Pune"]
MERCHANTS = ["Amazon", "Zomato", "Uber", "Flipkart", "Swiggy", "BigBasket", "IRCTC"]
CATEGORIES = ["entertainment", "food_dining", "gas_transport", "grocery_net", "grocery_pos",
              "health_fitness", "home", "kids_pets", "misc_net", "misc_pos",
              "personal_care", "shopping_net", "shopping_pos", "travel"]

N = int(sys.argv[1]) if len(sys.argv) > 1 else 200

token = requests.post(
    f"{BASE}/auth/login",
    json={"username": "admin", "password": "secret123"},
).json()["token"]
headers = {"Authorization": f"Bearer {token}"}


def home_city(user_id):
    return CITIES[user_id % len(CITIES)]


def send(user_id, amount, merchant, city):
    r = requests.post(
        f"{BASE}/transactions",
        headers=headers,
        json={
            "userId": user_id,
            "amount": amount,
            "merchant": merchant,
            "category": random.choice(CATEGORIES),
            "location": city,
        },
    )
    if not r.ok:
        print("Request failed:", r.status_code, r.text)
        r.raise_for_status()


for i in range(N):
    user = random.randint(1000, 5000)
    roll = random.random()

    if roll < 0.90:
        amount = min(round(random.lognormvariate(3.8, 0.8), 2), 400)
        send(user, amount, random.choice(MERCHANTS), home_city(user))
    elif roll < 0.95:
        send(user, round(random.uniform(100000, 500000), 2),
             random.choice(MERCHANTS), home_city(user))
    else:
        for _ in range(7):
            send(user, round(random.uniform(10, 300), 2),
                 random.choice(MERCHANTS), home_city(user))

    time.sleep(0.1)
    if (i + 1) % 50 == 0:
        print(f"sent {i + 1} events")

print("done")