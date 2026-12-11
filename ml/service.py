import json
from pathlib import Path

import pandas as pd
import xgboost as xgb
from fastapi import FastAPI
from pydantic import BaseModel

MODEL_DIR = Path(__file__).parent / "model"
meta = json.loads((MODEL_DIR / "meta.json").read_text())

model = xgb.XGBClassifier(enable_categorical=True)
model.load_model(MODEL_DIR / "fraud_model.json")

app = FastAPI(title="FraudShield ML service")


class Features(BaseModel):
    amt: float
    hour: int
    category: str
    txn_count_1h: int
    txn_count_24h: int
    amt_vs_avg: float
    secs_since_last: float | None = None   # None for a card's first transaction


@app.get("/health")
def health():
    return {"status": "ok", "threshold": meta["threshold"]}


@app.post("/predict")
def predict(f: Features):
    row = pd.DataFrame([{
        "amt": f.amt,
        "hour": f.hour,
        "category": f.category,
        "txn_count_1h": f.txn_count_1h,
        "txn_count_24h": f.txn_count_24h,
        "amt_vs_avg": f.amt_vs_avg,
        "secs_since_last": f.secs_since_last if f.secs_since_last is not None else float("nan"),
    }])
    row["category"] = pd.Categorical(row["category"], categories=meta["categories"])
    row = row[meta["features"]]

    score = float(model.predict_proba(row)[0, 1])
    return {
        "score": round(score, 4),
        "is_fraud": score >= meta["threshold"],
        "threshold": meta["threshold"],
    }