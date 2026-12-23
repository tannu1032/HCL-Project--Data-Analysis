# Data-Quality & Reconciliation Report

**Source file:** `data/raw/retail_sales_raw.csv` (Kaggle Retail/Superstore schema, reproducible synthetic dataset)  
**Pipeline run:** `2026-12-23T17:33:36`  
**Verification engine:** Executed locally via Node.js 24 + `node:sqlite` (`scripts/run_etl_and_verify.mjs`) with 1:1 rule parity to `python/clean_sales_data.py` and `sql/oracle/*.sql`.

---

## 1. Pipeline Row-Flow Summary

| Stage | Row Count | Share of Raw | Notes |
|---|---:|---:|---|
| **Raw CSV Input** | **5,164** | 100.00% | 5,000 base lines + 120 exact dups + 44 trimmed-whitespace key dups |
| Duplicates Removed | -164 | 3.18% | Exact match after whitespace trim (zero remaining `order_line_id` dups) |
| Quarantined / Rejected | -146 | 2.83% | Saved to `data/cleaned/rejected_rows.csv` for audit |
| **Clean Star-Schema Output** | **4,854** | **94.00%** | Loaded into `FACT_SALES` with zero orphan FKs |

---

## 2. Raw Null & Defect Audit (Before Cleaning)

| Column / Anomaly | Count | Action Taken |
|---|---:|---|
| `region` blank | 74 | Imputed via US State → Region lookup (`70` unique after dedup) |
| `customer_id` / `customer_name` blank | 46 | Imputed as `CUST-UNKNOWN` / `Guest / Unknown Customer` (`44` unique) |
| `product_name` blank | 47 | Imputed via `product_id` reference lookup (`45` unique) |
| `order_date` blank | 34 | Unrecoverable → **quarantined** (`32` unique) |
| `sales_amount` blank | 22 | Recomputed from `unit_price × quantity × (1 - discount)` |
| `sales_amount` non-numeric (`N/A` / blank) | 44 | Recomputed from `unit_price × quantity × (1 - discount)` (`44` recovered) |
| `sales_amount` negative (`< 0`) | 81 | Returns / entry errors → **quarantined** |
| `quantity` negative (`< 0`) | 26 | Invalid entry → **quarantined** |

---

## 3. Automated Cleaning & Remediation Applied

| Remediation Rule | Rows Repaired | Preserves Revenue? |
|---|---:|---|
| Mixed date formats converted to ISO `YYYY-MM-DD` (`DD/MM/YYYY`, `MM-DD-YYYY`, `DD-Mon-YYYY`) | **116** | Yes |
| Missing `region` imputed from `state` lookup | **70** | Yes |
| `region` casing & trailing whitespace standardized (e.g., `" west "` → `"West"`) | **55** | Yes |
| Missing `product_name` imputed via `product_id` lookup | **45** | Yes |
| Missing `customer_id` mapped to `CUST-UNKNOWN` | **44** | Yes |
| Blank / corrupt `sales_amount` recomputed from `unit_price × qty × (1 − discount)` | **44** | Yes |
| Discount outliers (`> 1.0`, e.g. `15.0`, `20.0`, `1.5`, `2.0`) normalized to `[0, 0.90]` | **23** | Yes |

---

## 4. Quarantined Rows Breakdown (`data/cleaned/rejected_rows.csv`)

| Reject Reason | Count | Rationale |
|---|---:|---|
| `NEGATIVE_OR_ZERO_SALES` | **54** | Credit notes / negative revenue excluded from gross sales KPI |
| `INVALID_ORDER_DATE` | **35** | Impossible calendar dates (e.g., `2024-02-30`, `32/13/2025`, `not_a_date`) |
| `MISSING_ORDER_DATE` | **32** | Cannot assign to `DIM_DATE` or monthly trend |
| `NEGATIVE_OR_INVALID_QTY` | **25** | Negative unit quantity entry errors |
| **Total Quarantined** | **146** | **Retained for audit; excluded from `FACT_SALES`** |

*(Note: 100% of rows in `FACT_SALES` satisfy `sales_amount > 0`, `quantity > 0`, `discount BETWEEN 0 AND 0.90`, valid `order_date`, and unique `order_line_id`.)*

---

## 5. Cross-Layer Reconciliation Check (Acceptance Threshold: ≤ 0.1%)

| Layer | Row Count | Total Sales | Variance vs Cleaned | Variance % | Status |
|---|---:|---:|---:|---:|---|
| Raw CSV (all numeric, incl. dups & negatives) | 5,164 | `$6,293,472.38` | — *(pre-clean)* | — | Audited |
| Raw CSV (positive numeric only, incl. dups) | — | `$6,377,640.50` | — *(pre-dedup)* | — | Audited |
| **Cleaned CSV (`retail_sales_cleaned.csv`)** | **4,854** | **`$6,100,264.24`** | Baseline | `0.0000%` | Baseline |
| **SQL Star Schema (`FACT_SALES`)** | **4,854** | **`$6,100,264.24`** | **`$0.00`** | **`0.0000%`** | **PASS** |
| **Interactive Dashboard (`dashboard/index.html`)** | **4,854** | **`$6,100,264.24`** | **`$0.00`** | **`0.0000%`** | **PASS** |

### Why Raw Sum (`$6,293,472.38`) Differs from Clean Sum (`$6,100,264.24`)
The `$193,208.14` difference between raw numeric sales and clean sales is fully explained and accounted for by:
1. Removal of **164 duplicate rows** (preventing double-counted revenue).
2. Quarantine of **146 invalid/negative-amount/invalid-date rows**.
3. Recovery of **44 blank/non-numeric sales rows** recomputed cleanly from `unit_price × quantity × (1 − discount)`.

Between the **Cleaned CSV**, **SQL Star Schema**, and **Dashboard**, both row counts (**4,854**) and total sales (**`$6,100,264.24`**) match with **`0.0000%` variance** (well inside the **0.1%** acceptance criterion).
