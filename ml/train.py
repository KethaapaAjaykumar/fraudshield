import json
import numpy as np
import xgboost as xgb
from pathlib import Path
from sklearn.metrics import (average_precision_score, confusion_matrix,
                             precision_recall_curve, precision_score,
                             recall_score, f1_score)

from model_utils import load_original_data

DATA = Path("data")
OUT = Path("model")
OUT.mkdir(exist_ok=True)

TARGET_PRECISION = 0.6   # business choice: at least 60% of flags should be real fraud


df, X, y, categories = load_original_data(DATA)

# Time-based split: fit on the first 80% of training dates, validate on the last 20%, test on fraudTest
is_train = df["is_train"]
cutoff = df.loc[is_train, "ts"].quantile(0.8)
fit_m = is_train & (df["ts"] <= cutoff)
val_m = is_train & (df["ts"] > cutoff)
test_m = ~is_train
X_fit, y_fit = X[fit_m], y[fit_m]
X_val, y_val = X[val_m], y[val_m]
X_test, y_test = X[test_m], y[test_m]

spw = np.sqrt((y_fit == 0).sum() / (y_fit == 1).sum())
print(f"scale_pos_weight = {spw:.1f}")

model = xgb.XGBClassifier(
    n_estimators=400, max_depth=6, learning_rate=0.1,
    subsample=0.8, colsample_bytree=0.8, scale_pos_weight=spw,
    tree_method="hist", enable_categorical=True,
    eval_metric="aucpr", n_jobs=-1,
)
model.fit(X_fit, y_fit)

# Choose the threshold on validation data only
vp = model.predict_proba(X_val)[:, 1]
p, r, t = precision_recall_curve(y_val, vp)
ok = np.where(p[:-1] >= TARGET_PRECISION)[0]
threshold = float(t[ok[np.argmax(r[ok])]]) if len(ok) else 0.5
print(f"Validation PR-AUC: {average_precision_score(y_val, vp):.4f}")
print(f"Chosen threshold (precision >= {TARGET_PRECISION} on validation): {threshold:.3f}")

# Report the test set once, at that threshold
tp_ = model.predict_proba(X_test)[:, 1]
pred = (tp_ >= threshold).astype(int)
tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()
print(f"\nTEST PR-AUC: {average_precision_score(y_test, tp_):.4f}")
print(f"TEST at threshold {threshold:.3f}: precision {precision_score(y_test, pred):.3f}, "
      f"recall {recall_score(y_test, pred):.3f}, f1 {f1_score(y_test, pred):.3f}")
print(f"Caught {tp} frauds, missed {fn}, false alarms {fp}, correct approvals {tn}")

print("\nFeature importance:")
for name, imp in sorted(zip(X_fit.columns, model.feature_importances_), key=lambda x: -x[1]):
    print(f"  {name:<16} {imp:.3f}")

model.save_model(OUT / "fraud_model.json")
(OUT / "meta.json").write_text(json.dumps({
    "features": list(X_fit.columns),
    "categories": categories,
    "threshold": threshold,
}, indent=2))
print("\nSaved model/fraud_model.json and model/meta.json")