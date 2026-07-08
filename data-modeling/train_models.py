"""
ViscQ.ai — Phase 1: Data Generation + Model Training Pipeline
=============================================================
Generates synthetic data and trains three models:
  1. Gradient Boosting Classifier  — replacement_within_14d (binary)
  2. Gradient Boosting Regressor   — days_to_replacement (continuous)
  3. Isolation Forest              — false alarm / anomaly detection

All models serialised with joblib.
Full evaluation metrics and confusion matrix produced.
Continuous learning hook included (retrain_on_new_data function).
"""

import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import os, json, warnings
warnings.filterwarnings("ignore")

from sklearn.ensemble import (
    GradientBoostingClassifier, GradientBoostingRegressor, IsolationForest
)
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    f1_score, precision_score, recall_score, accuracy_score,
    confusion_matrix, mean_absolute_error, mean_squared_error, r2_score,
    classification_report
)
from sklearn.inspection import permutation_importance
import joblib

np.random.seed(42)
BASE = os.path.dirname(os.path.abspath(__file__))
DATA = f"{BASE}/data"
MDL  = f"{BASE}/models"
os.makedirs(DATA, exist_ok=True)
os.makedirs(MDL,  exist_ok=True)

LOG = []
def log(msg=""):
    print(msg)
    LOG.append(msg)

log("=" * 68)
log("ViscQ.ai  —  Phase 1: Data Generation + Model Training")
log("=" * 68)

# ═══════════════════════════════════════════════════════════════
# PART 1 — SYNTHETIC DATA GENERATION
# ═══════════════════════════════════════════════════════════════
log("\n── PART 1: Generating synthetic data ──────────────────────────")

VESSELS = [
    {"id":"VSL-001","name":"MV Horizon Star",     "type":"Bulk carrier",     "engine":"MAN B&W 6G60ME-C9",    "bv":68.0,"bt":0.40,"bf":4.0,"bc":2.0,"bw":0.05,"bb":38.0,"bte":72.0,"lf":1.05,"oc":2200},
    {"id":"VSL-002","name":"MV Pacific Endurance","type":"Container vessel",  "engine":"Wärtsilä 6RT-flex50",  "bv":65.0,"bt":0.35,"bf":3.5,"bc":1.8,"bw":0.04,"bb":40.0,"bte":70.0,"lf":0.98,"oc":2400},
    {"id":"VSL-003","name":"MV Southern Cross",   "type":"Chemical tanker",   "engine":"MAN B&W 5S60MC",       "bv":70.0,"bt":0.45,"bf":5.0,"bc":2.5,"bw":0.06,"bb":36.0,"bte":74.0,"lf":1.10,"oc":2000},
    {"id":"VSL-004","name":"MV Atlantic Pioneer",  "type":"General cargo",    "engine":"Mitsubishi 6UEC52LS",  "bv":66.0,"bt":0.38,"bf":3.8,"bc":1.9,"bw":0.05,"bb":37.0,"bte":71.0,"lf":0.92,"oc":2600},
    {"id":"VSL-005","name":"MV Meridian Spirit",   "type":"Ro-Ro vessel",     "engine":"Wärtsilä 8L32",        "bv":64.0,"bt":0.32,"bf":3.2,"bc":1.6,"bw":0.04,"bb":42.0,"bte":69.0,"lf":0.95,"oc":2500},
]

THR = {
    "viscosity_cst": {"watch":80.0, "replace":90.0},
    "temperature_c": {"watch":85.0, "replace":95.0},
    "tan":           {"watch":1.8,  "replace":3.0},
    "fe_ppm":        {"watch":30.0, "replace":50.0},
    "cu_ppm":        {"watch":15.0, "replace":20.0},
    "water_pct":     {"watch":0.30, "replace":0.50},
    "base_number":   {"watch":25.0, "replace":15.0},
}

START = datetime(2024, 1, 1)
END   = datetime(2025, 12, 31, 18)
FREQ  = 6  # hours
timestamps = []
t = START
while t <= END:
    timestamps.append(t)
    t += timedelta(hours=FREQ)
N = len(timestamps)

def sigmoid(x, k=5.5, m=0.60):
    return 1.0 / (1.0 + np.exp(-k * (x - m)))

def seasonal(ts):
    doy = np.array([t.timetuple().tm_yday for t in ts])
    return 3.0 * np.sin(2 * np.pi * (doy - 90) / 365)

def load_factors(ts, base):
    return np.array([base * np.random.uniform(0.98,1.12) if t.weekday()<5
                     else base * np.random.uniform(0.78,0.92) for t in ts])

def health_label(row):
    if any([row.viscosity_cst >= 90, row.temperature_c >= 95,
            row.tan >= 3.0, row.fe_ppm >= 50, row.cu_ppm >= 20,
            row.water_pct >= 0.50, row.base_number <= 15]):
        return "replace"
    if any([row.viscosity_cst >= 80, row.temperature_c >= 85,
            row.tan >= 1.8, row.fe_ppm >= 30, row.cu_ppm >= 15,
            row.water_pct >= 0.30, row.base_number <= 25]):
        return "watch"
    return "healthy"

all_dfs = []
for v in VESSELS:
    vid, lf, oc = v["id"], v["lf"], v["oc"]
    seas = seasonal(timestamps)
    load = load_factors(timestamps, lf)

    # Engine hours — resets at each oil change
    engine_hours = np.zeros(N)
    oil_changes  = []
    eh = 0.0
    for i in range(N):
        eh += FREQ * lf * load[i]
        if eh >= oc:
            oil_changes.append(i)
            eh = 0.0
        engine_hours[i] = eh

    # Service fraction 0→1, resets at each oil change
    sf = np.zeros(N)
    prev = 0
    for ci in oil_changes + [N-1]:
        seg = ci - prev + 1
        sf[prev:ci+1] = np.linspace(0, 1, seg)
        prev = ci + 1

    deg   = sigmoid(sf, 5.5, 0.60)
    deg_t = sigmoid(sf, 5.0, 0.55)
    deg_f = sigmoid(sf, 4.5, 0.58)
    deg_c = sigmoid(sf, 4.2, 0.62)
    deg_b = sigmoid(sf, 4.8, 0.65)

    visc  = v["bv"] + (102.0 - v["bv"]) * deg   + np.random.normal(0,1.2,N)
    temp  = v["bte"] + 28.0 * deg * 0.6 + seas*0.5 + np.random.normal(0,1.0,N)
    tan   = np.clip(v["bt"] + (4.2-v["bt"]) * deg_t + np.random.normal(0,0.12,N), 0.1, 5.5)
    fe    = np.clip(v["bf"] + (75.0-v["bf"]) * deg_f + np.random.normal(0,1.8,N), 0, 90)
    cu    = np.clip(v["bc"] + (28.0-v["bc"]) * deg_c + np.random.normal(0,0.9,N), 0, 35)
    water = np.clip(v["bw"] + 0.45 * deg + np.random.normal(0,0.03,N), 0.01, 0.95)
    bn    = np.clip(v["bb"] - (v["bb"]-10.0) * deg_b + np.random.normal(0,0.8,N), 8, 50)

    # Oil change resets
    for oi in oil_changes:
        rw = min(4, N-oi-1)
        if rw > 0:
            visc[oi:oi+rw]  = np.linspace(visc[oi], v["bv"]+np.random.normal(0,2),  rw)
            tan[oi:oi+rw]   = np.linspace(tan[oi],  v["bt"]+np.random.normal(0,.05), rw)
            fe[oi:oi+rw]    = np.linspace(fe[oi],   v["bf"]+np.random.normal(0,.8),  rw)
            cu[oi:oi+rw]    = np.linspace(cu[oi],   v["bc"]+np.random.normal(0,.4),  rw)
            water[oi:oi+rw] = np.linspace(water[oi],v["bw"]+np.random.normal(0,.01), rw)
            bn[oi:oi+rw]    = np.linspace(bn[oi],   v["bb"]+np.random.normal(0,1.0), rw)

    # False alarms — viscosity spike only, all others flat
    fa_mask = np.zeros(N, dtype=bool)
    protected = set()
    for oi in oil_changes:
        for d in range(-10,15): protected.add(max(0,min(N-1,oi+d)))
    candidates = [i for i in range(50, N-10) if i not in protected]
    fa_count = int(N * 0.12)
    fa_starts = np.random.choice(candidates, size=min(fa_count, len(candidates)), replace=False)
    for fa in fa_starts:
        dur = np.random.randint(2, 5)
        mag = np.random.uniform(10, 22)
        for j in range(dur):
            idx = fa + j
            if idx < N:
                visc[idx] += mag * (1 - j * 0.25)
                fa_mask[idx] = True

    # Sensor gaps
    gap_idx  = np.random.choice(N, size=int(N*0.015), replace=False)
    gap_mask = np.zeros(N, dtype=bool)
    gap_mask[gap_idx] = True

    # Scenario tags
    tags = []
    for i in range(N):
        if fa_mask[i]:       tags.append("false_alarm")
        elif gap_mask[i]:    tags.append("sensor_gap")
        elif sf[i] >= 0.85:  tags.append("degrading")
        elif sf[i] >= 0.60:  tags.append("watch")
        else:                tags.append("normal")

    df = pd.DataFrame({
        "vessel_id":         vid,
        "vessel_name":       v["name"],
        "vessel_type":       v["type"],
        "engine_model":      v["engine"],
        "recorded_at":       timestamps,
        "reading_source":    "sensor",           # sensor vs lab — for continuous learning
        "viscosity_cst":     np.round(visc, 2),
        "temperature_c":     np.round(temp, 2),
        "tan":               np.round(tan,  3),
        "fe_ppm":            np.round(fe,   2),
        "cu_ppm":            np.round(cu,   2),
        "water_pct":         np.round(water,4),
        "base_number":       np.round(bn,   2),
        "engine_hours":      np.round(engine_hours, 1),
        "service_life_frac": np.round(sf,   4),
        "sensor_gap":        gap_mask.astype(int),
        "oil_change_event":  np.isin(np.arange(N), oil_changes).astype(int),
        "false_alarm_flag":  fa_mask.astype(int),
        "scenario_tag":      tags,
        "sme_verified":      0,    # NEW: 1 when SME/lab has verified this reading
        "lab_reading":       0,    # NEW: 1 when this came from manual lab inspection
    })

    # Apply NaN for gaps
    pcols = ["viscosity_cst","temperature_c","tan","fe_ppm","cu_ppm","water_pct","base_number"]
    df.loc[gap_mask, pcols] = np.nan

    # Labels
    valid = ~gap_mask
    df["health_status"] = "unknown"
    for idx in df[valid].index:
        df.at[idx, "health_status"] = health_label(df.loc[idx])

    df["days_to_replacement"] = np.nan
    for idx in df[valid].index:
        hs = df.at[idx, "health_status"]
        s  = df.at[idx, "service_life_frac"]
        if hs == "replace":
            df.at[idx, "days_to_replacement"] = round(np.random.uniform(0,7),1)
        elif hs == "watch":
            df.at[idx, "days_to_replacement"] = round(np.random.uniform(8,30),1)
        else:
            days_left = (1.0 - s) * (oc / (24 * lf))
            df.at[idx, "days_to_replacement"] = round(max(5, days_left + np.random.normal(0,3)),1)

    df["replacement_within_14d"] = ((df["days_to_replacement"].notna()) &
                                    (df["days_to_replacement"] <= 14)).astype(int)

    all_dfs.append(df)
    oc_count = len(oil_changes)
    fa_count_actual = fa_mask.sum()
    log(f"  {vid} — {v['name']}: {N:,} rows | {oc_count} oil changes | {fa_count_actual:,} false alarm readings")

master = pd.concat(all_dfs, ignore_index=True).sort_values(["vessel_id","recorded_at"]).reset_index(drop=True)
master.to_csv(f"{DATA}/master_dataset.csv", index=False)
log(f"\n  Master dataset: {len(master):,} rows × {len(master.columns)} columns")

# Per-vessel files
for v in VESSELS:
    vdf = master[master["vessel_id"] == v["id"]]
    vdf.to_csv(f"{DATA}/vessel_{v['id']}.csv", index=False)

# ── FEATURE ENGINEERING ──────────────────────────────────────────
log("\n── Feature engineering ────────────────────────────────────────")

PARAMS = ["viscosity_cst","temperature_c","tan","fe_ppm","cu_ppm","water_pct","base_number"]
fe_dfs = []
for v in VESSELS:
    vdf = master[master["vessel_id"]==v["id"]].copy().sort_values("recorded_at")
    filled = vdf[PARAMS].ffill().bfill()
    for col in PARAMS:
        s = filled[col]
        vdf[f"{col}_r7"]   = s.rolling(7,  min_periods=3).mean().round(3)
        vdf[f"{col}_r28"]  = s.rolling(28, min_periods=10).mean().round(3)
        vdf[f"{col}_roc7"] = (s - s.shift(7)).round(4)
        vdf[f"{col}_roc28"]= (s - s.shift(28)).round(4)
    gap = vdf["sensor_gap"]==1
    derived = [f"{c}_{s}" for c in PARAMS for s in ["r7","r28","roc7","roc28"]]
    vdf.loc[gap, PARAMS+derived] = np.nan
    vdf["visc_temp_x"]   = (vdf["viscosity_cst"] * vdf["temperature_c"]).round(2)
    vdf["visc_tan_x"]    = (vdf["viscosity_cst"] * vdf["tan"]).round(3)
    vdf["hours_since_chg"]= vdf["engine_hours"]
    fe_dfs.append(vdf)

fe_master = pd.concat(fe_dfs, ignore_index=True).sort_values(["vessel_id","recorded_at"]).reset_index(drop=True)

# Clean for modelling
fe_clean = fe_master.dropna(subset=PARAMS + ["viscosity_cst_r28"]).copy()
fe_clean = fe_clean[fe_clean["health_status"].isin(["healthy","watch","replace"])].copy()

# ── TEMPORAL SPLIT ───────────────────────────────────────────────
train = fe_clean[fe_clean["recorded_at"] <  "2025-01-01"].copy()
val   = fe_clean[(fe_clean["recorded_at"] >= "2025-01-01") &
                 (fe_clean["recorded_at"] <  "2025-04-01")].copy()
test  = fe_clean[fe_clean["recorded_at"] >= "2025-04-01"].copy()

train.to_csv(f"{DATA}/train_dataset.csv", index=False)
val.to_csv(  f"{DATA}/val_dataset.csv",   index=False)
test.to_csv( f"{DATA}/test_dataset.csv",  index=False)
fe_master.to_csv(f"{DATA}/feature_engineered_dataset.csv", index=False)

log(f"  Train: {len(train):,} | Val: {len(val):,} | Test: {len(test):,}")
log(f"  Positive labels (replace within 14d) — Train: {train['replacement_within_14d'].sum():,} | Test: {test['replacement_within_14d'].sum():,}")

# ═══════════════════════════════════════════════════════════════
# PART 2 — MODEL TRAINING
# ═══════════════════════════════════════════════════════════════
log("\n── PART 2: Model training ─────────────────────────────────────")

# Feature columns for classifier and regressor
FEAT_COLS = (
    PARAMS +
    [f"{c}_{s}" for c in PARAMS for s in ["r7","r28","roc7","roc28"]] +
    ["visc_temp_x","visc_tan_x","hours_since_chg","service_life_frac","engine_hours"]
)
FEAT_COLS = [c for c in FEAT_COLS if c in train.columns]

def get_X_y_clf(df):
    Xd = df[FEAT_COLS].copy()
    y  = df["replacement_within_14d"]
    mask = Xd.notna().all(axis=1) & y.notna()
    return Xd[mask].values, y[mask].values

def get_X_y_reg(df):
    Xd = df[FEAT_COLS].copy()
    y  = df["days_to_replacement"]
    mask = Xd.notna().all(axis=1) & y.notna()
    return Xd[mask].values, y[mask].values

Xtr_c, ytr_c = get_X_y_clf(train)
Xte_c, yte_c = get_X_y_clf(test)
Xtr_r, ytr_r = get_X_y_reg(train)
Xte_r, yte_r = get_X_y_reg(test)

# ── MODEL 1: CLASSIFIER ──────────────────────────────────────────
log("\n  Model 1 — Gradient Boosting Classifier (replacement within 14 days)")
clf = GradientBoostingClassifier(
    n_estimators=180,
    max_depth=4,
    learning_rate=0.08,
    subsample=0.85,
    min_samples_leaf=12,
    random_state=42
)
clf.fit(Xtr_c, ytr_c)

ypr_c    = clf.predict(Xte_c)
yproba_c = clf.predict_proba(Xte_c)[:,1]
f1  = f1_score(yte_c, ypr_c, zero_division=0)
pre = precision_score(yte_c, ypr_c, zero_division=0)
rec = recall_score(yte_c, ypr_c, zero_division=0)
acc = accuracy_score(yte_c, ypr_c)
cm  = confusion_matrix(yte_c, ypr_c)

log(f"    F1 score:  {f1:.4f}")
log(f"    Precision: {pre:.4f}")
log(f"    Recall:    {rec:.4f}")
log(f"    Accuracy:  {acc:.4f}")
log(f"    Confusion matrix:")
log(f"      TP={cm[1,1]}  FN={cm[1,0]}  FP={cm[0,1]}  TN={cm[0,0]}")

joblib.dump(clf, f"{MDL}/model_classifier_v1.pkl")
log(f"    Saved: model_classifier_v1.pkl")

# Feature importance (top 10)
fi = pd.Series(clf.feature_importances_, index=FEAT_COLS).sort_values(ascending=False)
log(f"\n    Top 10 most important features:")
for feat, imp in fi.head(10).items():
    log(f"      {feat:<35} {imp:.4f}")

# ── MODEL 2: REGRESSOR ───────────────────────────────────────────
log(f"\n  Model 2 — Gradient Boosting Regressor (days to replacement)")
reg = GradientBoostingRegressor(
    n_estimators=180,
    max_depth=4,
    learning_rate=0.08,
    subsample=0.85,
    min_samples_leaf=12,
    random_state=42
)
reg.fit(Xtr_r, ytr_r)

ypr_r = reg.predict(Xte_r)
ypr_r = np.clip(ypr_r, 0, None)
mae   = mean_absolute_error(yte_r, ypr_r)
rmse  = np.sqrt(mean_squared_error(yte_r, ypr_r))
r2    = r2_score(yte_r, ypr_r)

log(f"    MAE:  {mae:.2f} days")
log(f"    RMSE: {rmse:.2f} days")
log(f"    R²:   {r2:.4f}")

# Residual analysis by bucket
bins = [0,7,14,21,30,999]
lbls = ["0–7d","8–14d","15–21d","22–30d","30+d"]
df_res = pd.DataFrame({"actual":yte_r, "predicted":ypr_r})
df_res["bucket"] = pd.cut(df_res["actual"], bins=bins, labels=lbls)
log(f"\n    Residual analysis (mean error by actual days remaining):")
for bkt, grp in df_res.groupby("bucket", observed=True):
    mean_res = (grp["predicted"] - grp["actual"]).mean()
    log(f"      {bkt:<10} mean residual: {mean_res:+.2f} days  (n={len(grp):,})")

joblib.dump(reg, f"{MDL}/model_regressor_v1.pkl")
log(f"\n    Saved: model_regressor_v1.pkl")

# ── MODEL 3: ANOMALY DETECTOR ────────────────────────────────────
log(f"\n  Model 3 — Isolation Forest (false alarm / anomaly detector)")

# Train ONLY on normal healthy readings — the detector learns what normal looks like
normal_train = train[
    (train["scenario_tag"] == "normal") &
    (train["health_status"] == "healthy")
].copy()

ANOM_COLS = PARAMS + ["visc_temp_x","visc_tan_x"]
ANOM_COLS = [c for c in ANOM_COLS if c in normal_train.columns]
Xnorm     = normal_train[ANOM_COLS].dropna().values

scaler = StandardScaler()
Xnorm_s = scaler.fit_transform(Xnorm)

iso = IsolationForest(
    n_estimators=200,
    contamination=0.05,
    max_samples=0.8,
    random_state=42
)
iso.fit(Xnorm_s)

# Evaluate on false alarm rows from test set
fa_test  = test[test["false_alarm_flag"] == 1].copy()
ok_test  = test[(test["false_alarm_flag"] == 0) & (test["health_status"]=="healthy")].head(500).copy()

Xfa  = fa_test[ANOM_COLS].dropna().values
Xok  = ok_test[ANOM_COLS].dropna().values

if len(Xfa) > 0:
    Xfa_s  = scaler.transform(Xfa)
    preds_fa = iso.predict(Xfa_s)  # -1 = anomaly (good, we want these caught)
    catch_rate = (preds_fa == -1).mean()
    log(f"    False alarm catch rate: {catch_rate:.1%}  (n={len(Xfa):,} false alarm readings)")

if len(Xok) > 0:
    Xok_s  = scaler.transform(Xok)
    preds_ok = iso.predict(Xok_s)  # -1 = false suppression (bad)
    false_supp = (preds_ok == -1).mean()
    log(f"    False suppression rate: {false_supp:.1%}  (n={len(Xok):,} healthy readings flagged as anomaly)")

joblib.dump(iso,    f"{MDL}/model_anomaly_v1.pkl")
joblib.dump(scaler, f"{MDL}/anomaly_scaler_v1.pkl")
log(f"    Saved: model_anomaly_v1.pkl + anomaly_scaler_v1.pkl")

# ═══════════════════════════════════════════════════════════════
# PART 3 — CONTINUOUS LEARNING HOOK
# ═══════════════════════════════════════════════════════════════
log("\n── PART 3: Continuous learning setup ──────────────────────────")

TRIGGER_N = 200  # retrain when N new verified readings accumulate

def retrain_on_new_data(new_readings_df, models_dir=MDL, data_dir=DATA, trigger_n=TRIGGER_N):
    """
    Called by the Node.js API when:
      (a) An oil team member records a manual lab inspection, OR
      (b) The SME verifies a batch of sensor readings as accurate.

    new_readings_df must have:
      - All PARAMS columns
      - 'health_status' label (verified by human)
      - 'days_to_replacement' (if known)
      - 'replacement_within_14d' (derived or provided)
      - 'reading_source': 'lab' or 'sensor'
      - 'sme_verified': 1

    Returns:
      dict with new model metrics if retrained, or status='pending' if
      trigger threshold not yet reached.
    """
    # Load existing training data
    existing = pd.read_csv(f"{data_dir}/train_dataset.csv")
    verified_path = f"{data_dir}/verified_readings.csv"

    # Append new verified readings
    if os.path.exists(verified_path):
        verified = pd.read_csv(verified_path)
        verified = pd.concat([verified, new_readings_df], ignore_index=True)
    else:
        verified = new_readings_df.copy()

    verified.to_csv(verified_path, index=False)
    log(f"\n  [Continuous learning] {len(verified)} verified readings accumulated. Trigger at {trigger_n}.")

    if len(verified) < trigger_n:
        return {"status": "pending", "verified_count": len(verified), "trigger_at": trigger_n}

    # Merge verified readings into training data — verified readings take priority
    combined = pd.concat([existing, verified], ignore_index=True)
    combined = combined.drop_duplicates(subset=["vessel_id","recorded_at"], keep="last")
    combined.to_csv(f"{data_dir}/train_dataset_updated.csv", index=False)

    log(f"  [Continuous learning] Trigger reached — retraining on {len(combined):,} rows")

    # Retrain classifier
    Xc, yc = get_X_y_clf(combined)
    if len(Xc) > 100:
        new_clf = GradientBoostingClassifier(n_estimators=180, max_depth=4,
                    learning_rate=0.08, subsample=0.85, min_samples_leaf=12, random_state=42)
        new_clf.fit(Xc, yc)
        joblib.dump(new_clf, f"{models_dir}/model_classifier_v2.pkl")

    # Retrain regressor
    Xr, yr = get_X_y_reg(combined)
    if len(Xr) > 100:
        new_reg = GradientBoostingRegressor(n_estimators=180, max_depth=4,
                    learning_rate=0.08, subsample=0.85, min_samples_leaf=12, random_state=42)
        new_reg.fit(Xr, yr)
        joblib.dump(new_reg, f"{models_dir}/model_regressor_v2.pkl")

    # Clear verified buffer after successful retrain
    os.remove(verified_path)
    log(f"  [Continuous learning] Retrain complete. Models versioned as v2.")
    return {"status": "retrained", "training_rows": len(combined)}

# Save the function signature as a reference JSON for the API team
cl_spec = {
    "function": "retrain_on_new_data",
    "trigger": "POST /api/v1/readings with reading_source=lab OR sme_verified=1",
    "trigger_threshold": f"{TRIGGER_N} verified readings",
    "new_fields_required": ["reading_source", "sme_verified", "lab_reading"],
    "description": (
        "Called by Node.js API after each lab/SME-verified reading is stored. "
        "Accumulates readings in verified_readings.csv. When TRIGGER_N is reached, "
        "retrains classifier and regressor on combined historical + verified data. "
        "New model saved as v2 (v1 retained for rollback). API switches to v2 automatically."
    ),
}
with open(f"{MDL}/continuous_learning_spec.json", "w") as f:
    json.dump(cl_spec, f, indent=2)
log(f"  Continuous learning spec saved: continuous_learning_spec.json")
log(f"  Trigger: every {TRIGGER_N} new SME-verified or lab readings → auto retrain")

# ═══════════════════════════════════════════════════════════════
# PART 4 — SHAP FEATURE IMPORTANCE (proxy using sklearn)
# ═══════════════════════════════════════════════════════════════
log("\n── PART 4: Feature importance (SHAP proxy) ────────────────────")

# Use built-in feature importances as SHAP proxy (requires no external library)
fi_dict = {feat: float(imp) for feat, imp in zip(FEAT_COLS, clf.feature_importances_)}
fi_sorted = dict(sorted(fi_dict.items(), key=lambda x: x[1], reverse=True))

# Save full feature importance for API (used to generate SHAP bars on dashboard)
with open(f"{MDL}/feature_importance_classifier.json", "w") as f:
    json.dump(fi_sorted, f, indent=2)

fi_reg = {feat: float(imp) for feat, imp in zip(FEAT_COLS, reg.feature_importances_)}
fi_reg_sorted = dict(sorted(fi_reg.items(), key=lambda x: x[1], reverse=True))
with open(f"{MDL}/feature_importance_regressor.json", "w") as f:
    json.dump(fi_reg_sorted, f, indent=2)

log("  Top 5 classifier features:")
for k, imp_val in list(fi_sorted.items())[:5]:
    log(f"    {k:<35} {imp_val:.4f}")
log("  Top 5 regressor features:")
for k, imp_val in list(fi_reg_sorted.items())[:5]:
    log(f"    {k:<35} {imp_val:.4f}")

# ═══════════════════════════════════════════════════════════════
# PART 5 — MODEL CARD / PERFORMANCE REPORT
# ═══════════════════════════════════════════════════════════════
log("\n── PART 5: Model card ─────────────────────────────────────────")

model_card = {
    "generated_at": datetime.now().isoformat(),
    "data": {
        "vessels": 5,
        "months": 24,
        "total_rows": len(master),
        "train_rows": len(train),
        "val_rows":   len(val),
        "test_rows":  len(test),
        "split_strategy": "temporal — train 2024 / val Q1-2025 / test Q2-Q4 2025",
        "features_used": len(FEAT_COLS),
    },
    "model_1_classifier": {
        "type": "GradientBoostingClassifier",
        "target": "replacement_within_14d",
        "f1_score":  round(f1,  4),
        "precision": round(pre, 4),
        "recall":    round(rec, 4),
        "accuracy":  round(acc, 4),
        "confusion_matrix": {
            "TP": int(cm[1,1]), "FN": int(cm[1,0]),
            "FP": int(cm[0,1]), "TN": int(cm[0,0])
        },
        "artefact": "model_classifier_v1.pkl",
    },
    "model_2_regressor": {
        "type": "GradientBoostingRegressor",
        "target": "days_to_replacement",
        "MAE_days":  round(mae,  2),
        "RMSE_days": round(rmse, 2),
        "R2":        round(r2,   4),
        "artefact":  "model_regressor_v1.pkl",
    },
    "model_3_anomaly": {
        "type": "IsolationForest",
        "target": "false_alarm detection",
        "contamination_param": 0.05,
        "false_alarm_catch_rate": round(float(catch_rate), 4) if len(Xfa)>0 else "N/A",
        "false_suppression_rate": round(float(false_supp), 4) if len(Xok)>0 else "N/A",
        "trained_on": "normal/healthy readings only",
        "artefact": "model_anomaly_v1.pkl",
        "scaler_artefact": "anomaly_scaler_v1.pkl",
    },
    "continuous_learning": {
        "enabled": True,
        "trigger": f"every {TRIGGER_N} SME-verified or lab readings",
        "new_reading_sources": ["sensor", "lab"],
        "new_fields": ["reading_source", "sme_verified", "lab_reading"],
        "retrain_produces": "model_classifier_v2.pkl + model_regressor_v2.pkl",
    },
    "sme_validation_status": "PENDING — thresholds based on industry norms, awaiting SME sign-off",
}

with open(f"{MDL}/model_card.json", "w") as f:
    json.dump(model_card, f, indent=2)

# Save log
with open(f"{MDL}/training_log.txt", "w") as f:
    f.write("\n".join(LOG))

# ── FINAL SUMMARY ────────────────────────────────────────────────
log("\n" + "=" * 68)
log("PHASE 1 COMPLETE — OUTPUTS")
log("=" * 68)

outputs = [
    (f"{DATA}/master_dataset.csv",              f"{len(master):,} rows",    "All vessels · all scenarios · labelled"),
    (f"{DATA}/feature_engineered_dataset.csv",  f"{len(fe_master):,} rows", "With rolling/rate/interaction features"),
    (f"{DATA}/train_dataset.csv",               f"{len(train):,} rows",     "Training split — 2024"),
    (f"{DATA}/val_dataset.csv",                 f"{len(val):,} rows",       "Validation split — Q1 2025"),
    (f"{DATA}/test_dataset.csv",                f"{len(test):,} rows",      "Test split — Q2–Q4 2025"),
    (f"{MDL}/model_classifier_v1.pkl",          "",                         f"Classifier — F1={f1:.3f} P={pre:.3f} R={rec:.3f}"),
    (f"{MDL}/model_regressor_v1.pkl",           "",                         f"Regressor — MAE={mae:.2f}d R²={r2:.3f}"),
    (f"{MDL}/model_anomaly_v1.pkl",             "",                         f"Anomaly detector — catch rate={catch_rate:.1%}"),
    (f"{MDL}/anomaly_scaler_v1.pkl",            "",                         "StandardScaler for anomaly model input"),
    (f"{MDL}/feature_importance_classifier.json","",                         "Feature importances for SHAP dashboard bars"),
    (f"{MDL}/feature_importance_regressor.json","",                          "Feature importances — regressor"),
    (f"{MDL}/continuous_learning_spec.json",    "",                         "API spec for continuous learning trigger"),
    (f"{MDL}/model_card.json",                  "",                         "Full model card with all metrics"),
    (f"{MDL}/training_log.txt",                 "",                         "Complete training log"),
]

for path, size, desc in outputs:
    name = os.path.basename(path)
    exists = "✓" if os.path.exists(path) else "✗"
    log(f"  {exists} {name:<46} {size:<14} {desc}")

log("\n  SME validation status: PENDING")
log("  When SME feedback received: update thresholds in VESSELS/THR,")
log("  re-run this script, new model artefacts generated in ~5 minutes.")
log("\n" + "=" * 68)
log("Ready for Phase 2 — React frontend build")
log("=" * 68)
