import numpy as np
import pandas as pd


FEATURES = [
    "amt",
    "hour",
    "category",
    "txn_count_1h",
    "txn_count_24h",
    "amt_vs_avg",
    "secs_since_last",
]


def count_prior(secs, window):
    """Count earlier rows for the same card within a time window."""
    values = secs.to_numpy()
    left = np.searchsorted(values, values - window, side="left")
    return pd.Series(np.arange(len(values)) - left, index=secs.index)


def build_feature_frame(df):
    frame = df.copy()
    frame["ts"] = pd.to_datetime(frame["trans_date_trans_time"])
    frame = frame.sort_values(["cc_num", "ts"]).reset_index(drop=True)
    frame["secs"] = (frame["ts"] - pd.Timestamp("2019-01-01")).dt.total_seconds()

    grouped = frame.groupby("cc_num")
    frame["secs_since_last"] = grouped["secs"].diff()
    frame["txn_count_1h"] = grouped["secs"].transform(
        lambda secs: count_prior(secs, 3600)
    )
    frame["txn_count_24h"] = grouped["secs"].transform(
        lambda secs: count_prior(secs, 86400)
    )
    previous_average = grouped["amt"].transform(
        lambda amounts: amounts.expanding().mean().shift(1)
    )
    frame["amt_vs_avg"] = (frame["amt"] / previous_average).fillna(1.0)
    return frame


def feature_matrix(df, categories):
    hour = df["ts"].dt.hour if "ts" in df else df["hour"]
    frame = pd.DataFrame({
        "amt": df["amt"],
        "hour": hour,
        "category": pd.Categorical(df["category"], categories=categories),
        "txn_count_1h": df["txn_count_1h"],
        "txn_count_24h": df["txn_count_24h"],
        "amt_vs_avg": df["amt_vs_avg"],
        "secs_since_last": df["secs_since_last"],
    })
    return frame[FEATURES]


def load_original_data(data_dir):
    train = pd.read_csv(data_dir / "fraudTrain.csv")
    test = pd.read_csv(data_dir / "fraudTest.csv")
    train["is_train"] = True
    test["is_train"] = False

    frame = pd.concat([train, test], ignore_index=True)
    frame = build_feature_frame(frame)
    categories = sorted(train["category"].unique())
    return frame, feature_matrix(frame, categories), frame["is_fraud"], categories
