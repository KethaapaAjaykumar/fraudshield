import json
import os
import shutil
from pathlib import Path

import mysql.connector
import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    precision_recall_curve,
)

from model_utils import FEATURES, feature_matrix, load_original_data


DATA = Path("data")
OUT = Path("model")
TARGET_PRECISION = 0.6


def load_review_cases(categories):
    password = os.environ.get("DB_PASSWORD")
    if not password:
        raise RuntimeError("DB_PASSWORD is required")

    connection = mysql.connector.connect(
        host=os.environ.get("DB_HOST", "localhost"),
        port=int(os.environ.get("DB_PORT", "3306")),
        database=os.environ.get("DB_NAME", "fraud_db"),
        user=os.environ.get("DB_USER", "root"),
        password=password,
    )
    cursor = connection.cursor()
    cursor.execute("""
        SELECT amount, feat_hour, category, feat_count1h, feat_count24h,
               feat_amt_vs_avg, feat_secs_since_last, review_status
        FROM transactions
        WHERE review_status IN ('CONFIRMED_FRAUD', 'FALSE_ALARM')
          AND feat_hour IS NOT NULL
          AND feat_count1h IS NOT NULL
          AND feat_count24h IS NOT NULL
          AND feat_amt_vs_avg IS NOT NULL
    """)
    rows = cursor.fetchall()
    cursor.close()
    connection.close()

    if not rows:
        raise RuntimeError("No reviewed transactions with feature snapshots found")

    reviews = pd.DataFrame(rows, columns=[
        "amt",
        "hour",
        "category",
        "txn_count_1h",
        "txn_count_24h",
        "amt_vs_avg",
        "secs_since_last",
        "review_status",
    ])
    reviews["hour"] = reviews["hour"].astype(int)
    reviews["txn_count_1h"] = reviews["txn_count_1h"].astype(int)
    reviews["txn_count_24h"] = reviews["txn_count_24h"].astype(int)
    reviews["amt"] = reviews["amt"].astype(float)
    reviews["amt_vs_avg"] = reviews["amt_vs_avg"].astype(float)
    reviews["secs_since_last"] = reviews["secs_since_last"].astype(float)

    labels = reviews["review_status"].map({
        "CONFIRMED_FRAUD": 1,
        "FALSE_ALARM": 0,
    })
    return feature_matrix(reviews, categories), labels, reviews["review_status"]


def choose_threshold(labels, scores):
    precision, recall, thresholds = precision_recall_curve(labels, scores)
    eligible = np.where(precision[:-1] >= TARGET_PRECISION)[0]
    if len(eligible) == 0:
        return 0.5
    return float(thresholds[eligible[np.argmax(recall[eligible])]])


def train_model(features, labels):
    scale_pos_weight = np.sqrt(
        (labels == 0).sum() / (labels == 1).sum()
    )
    model = xgb.XGBClassifier(
        n_estimators=400,
        max_depth=6,
        learning_rate=0.1,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        tree_method="hist",
        enable_categorical=True,
        eval_metric="aucpr",
        n_jobs=-1,
    )
    model.fit(features, labels)
    return model


def swap_candidate():
    backup_model = OUT / "fraud_model.json.bak"
    backup_meta = OUT / "meta.json.bak"
    shutil.copy2(OUT / "fraud_model.json", backup_model)
    shutil.copy2(OUT / "meta.json", backup_meta)
    shutil.copy2(OUT / "fraud_model_v2.json", OUT / "fraud_model.json")
    shutil.copy2(OUT / "meta_v2.json", OUT / "meta.json")


def main():
    frame, features, labels, categories = load_original_data(DATA)
    is_train = frame["is_train"]
    cutoff = frame.loc[is_train, "ts"].quantile(0.8)
    fit_mask = is_train & (frame["ts"] <= cutoff)
    validation_mask = is_train & (frame["ts"] > cutoff)
    test_mask = ~is_train

    review_features, review_labels, review_status = load_review_cases(categories)
    fit_features = pd.concat([features[fit_mask], review_features], ignore_index=True)
    fit_labels = pd.concat([labels[fit_mask], review_labels], ignore_index=True)

    model = train_model(fit_features, fit_labels)
    validation_scores = model.predict_proba(features[validation_mask])[:, 1]
    threshold = choose_threshold(labels[validation_mask], validation_scores)

    test_scores = model.predict_proba(features[test_mask])[:, 1]
    candidate_pr_auc = average_precision_score(labels[test_mask], test_scores)

    candidate_model_path = OUT / "fraud_model_v2.json"
    candidate_meta_path = OUT / "meta_v2.json"
    model.save_model(candidate_model_path)
    candidate_meta_path.write_text(json.dumps({
        "features": FEATURES,
        "categories": categories,
        "threshold": threshold,
        "review_count": len(review_status),
        "confirmed_fraud": int((review_status == "CONFIRMED_FRAUD").sum()),
        "false_alarm": int((review_status == "FALSE_ALARM").sum()),
    }, indent=2))

    old_model = xgb.XGBClassifier(enable_categorical=True)
    old_model.load_model(OUT / "fraud_model.json")
    old_scores = old_model.predict_proba(features[test_mask])[:, 1]
    old_pr_auc = average_precision_score(labels[test_mask], old_scores)

    print(f"Reviewed cases: {len(review_status)}")
    print(f"Old test PR-AUC: {old_pr_auc:.4f}")
    print(f"Candidate test PR-AUC: {candidate_pr_auc:.4f}")

    if candidate_pr_auc > old_pr_auc:
        swap_candidate()
        print("Candidate is better; current model was replaced.")
    else:
        print("Candidate is not better; current model was kept.")

    candidate_predictions = (test_scores >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(
        labels[test_mask], candidate_predictions
    ).ravel()
    print(f"Candidate threshold: {threshold:.4f}")
    print(f"Candidate test confusion matrix: tp={tp}, fp={fp}, fn={fn}, tn={tn}")


if __name__ == "__main__":
    main()
