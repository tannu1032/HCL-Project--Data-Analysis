# Retail Sales Performance Dashboard

End-to-end analytics portfolio project demonstrating **Python (`pandas`) data cleaning**, **Oracle SQL star-schema warehousing & window functions**, **cross-layer reconciliation (≤ 0.1% tolerance)**, and an **interactive BI dashboard** (both a complete **Power BI build kit** and a **live offline HTML dashboard**).

![Star Schema](docs/star_schema.svg)

---

## Key Verified Results

| Metric | Value | Status |
|---|---:|---|
| **Raw CSV Rows** | `5,164` | Seeded with realistic nulls, dups, negatives, mixed dates & outliers |
| **Duplicates Removed** | `164` | Exact + trimmed-whitespace business-key duplicates |
| **Quarantined Rows** | `146` | Saved to `data/cleaned/rejected_rows.csv` |
| **Clean Star-Schema Rows (`FACT_SALES`)** | **`4,854`** | `94.00%` retention, zero orphan FKs |
| **Total Sales (CSV = SQL DW = Dashboard)** | **`$6,100,264.24`** | **`0.0000%` variance (PASS vs `0.1%` threshold)** |
| **Total Profit / Margin** | `$766,703.71` / `12.57%` | Across `3,216` orders & `521` customers |
| **KPIs / Slicers** | **8 KPIs / 4 Slicers** | Exceeds `≥ 5 KPIs` and `≥ 3 slicers` requirement |
| **#1 Product** | XeroMax High-Speed Copier | `$860,584.62` sales (`23.89%` margin) |
| **Peak Month** | December 2025 | `$292,819.64` sales (`205` orders) |

---

## Executive Insights Highlight
- **2025 Growth Surge:** Annual sales climbed `$1.78M (2023)` → `$1.94M (2024, +8.87%)` → **`$2.38M (2025, +23.08%)`**.
- **Heavy Discount Erosion:** `0%` discount orders earn **`24.48%` margin (`+$619.8K`)**, whereas `26%+` discounts lose **`-$193.0K` (`-18.68%` margin)**.
- **Central Region Opportunity:** Averages **`19.17%` discount** and only **`5.42%` margin** (vs `15.77%` in West).
- **Loss-Making Top Sellers:** *StandingPro Electric Desk 60in* (`#5`, `-$10.0K`) and *OakLine Conference Table 8ft* (`#7`, `-$17.1K`).

See full analysis in [docs/insights_summary.md](docs/insights_summary.md).

---

## Project Structure

```text
sales-performance-dashboard/
├── dashboard/
│   └── index.html                     # Live interactive offline dashboard (open directly in browser!)
├── data/
│   ├── raw/retail_sales_raw.csv       # Kaggle-schema raw CSV (5,164 rows with defects)
│   ├── cleaned/                       # Clean flat CSV, reject log & star-schema CSVs
│   └── processed/                     # DQ summary JSON, analytics JSON, SQLite parity DW
├── docs/
│   ├── problem_statement_and_kpis.md  # Business problem, stakeholders & 8 KPI definitions
│   ├── star_schema_diagram.md         # Mermaid ER star-schema & ETL architecture flowchart
│   ├── star_schema.svg                # Standalone visual star-schema diagram
│   ├── data_quality_report.md         # Exact defect audit & reconciliation proof
│   ├── insights_summary.md            # Executive findings & prioritized recommendations
│   └── demo_video_script.md           # 3–4 min scene-by-scene recording script
├── powerbi/
│   ├── POWER_BI_BUILD_GUIDE.md        # Step-by-step .pbix build guide (Oracle or CSV)
│   ├── dax_measures.dax               # Full DAX measures library (KPIs, YoY, MoM, Top 10)
│   └── theme_executive.json           # Custom executive slate JSON theme
├── python/
│   ├── clean_sales_data.py            # Production pandas ETL + optional Oracle loader
│   ├── sales_cleaning_and_eda.ipynb   # Jupyter Notebook for cleaning, EDA & charts
│   └── requirements.txt               # Pinned Python dependencies
├── scripts/
│   ├── generate_sample_data.mjs       # Reproducible Kaggle-schema dataset generator
│   ├── run_etl_and_verify.mjs         # Executed Node 24 + SQLite parity verification runner
│   └── build_dashboard_html.mjs       # Builds self-contained dashboard/index.html
└── sql/oracle/
    ├── 01_ddl_star_schema.sql         # Oracle staging, audit, DIM & FACT DDL + indexes
    ├── 02_load_and_transform.sql      # Idempotent MERGE load with ROW_NUMBER dedup & reject logging
    ├── 02b_stg_retail_sales.ctl       # SQL*Loader control file
    ├── 03_analytical_queries.sql      # JOINs, ROLLUP, RANK, DENSE_RANK, LAG, moving avg
    ├── 04_reporting_views.sql         # 6 Power BI-ready Oracle views
    └── 05_reconciliation_checks.sql   # Post-load reconciliation & orphan FK audit
```

---

## Quick Start

### 1. Open the Live Interactive Dashboard (Instant — Zero Setup)
Open [`dashboard/index.html`](dashboard/index.html) directly in Chrome, Edge, or Firefox. All 4,854 reconciled rows are embedded offline — test all 4 slicers, time drill-down (`Year → Quarter → Month`), geography drill-down (`Region → Top States`), Category matrix expand/collapse, and the Reconciliation & DQ tab!

### 2. Run the Python `pandas` Cleaning Pipeline
```bash
pip install -r python/requirements.txt
python python/clean_sales_data.py
# Or drop in your own Kaggle Superstore CSV:
python python/clean_sales_data.py --input path/to/Sample-Superstore.csv
```
*(Optional: set `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_DSN` and pass `--load-oracle` to bulk-load `STG_RETAIL_SALES`.)*

### 3. Run the Oracle SQL Star-Schema Pipeline
Execute in SQLcl / SQL*Plus / SQL Developer in order:
1. `@sql/oracle/01_ddl_star_schema.sql`
2. Load CSV via `sqlldr userid=user/pass@dsn control=sql/oracle/02b_stg_retail_sales.ctl` *(or `--load-oracle`)*
3. `@sql/oracle/02_load_and_transform.sql`
4. `@sql/oracle/04_reporting_views.sql`
5. `@sql/oracle/05_reconciliation_checks.sql`
6. `@sql/oracle/03_analytical_queries.sql`

### 4. Build the Power BI `.pbix` File
Follow [`powerbi/POWER_BI_BUILD_GUIDE.md`](powerbi/POWER_BI_BUILD_GUIDE.md) using `powerbi/theme_executive.json` and `powerbi/dax_measures.dax` (~10 min in Power BI Desktop).

### 5. Re-Run Local End-to-End Verification (Node.js 24)
```bash
node scripts/generate_sample_data.mjs
node scripts/run_etl_and_verify.mjs
node scripts/build_dashboard_html.mjs
```

---

## Deliverables Checklist

- [x] Problem statement & formal KPI definitions (`docs/problem_statement_and_kpis.md`)
- [x] ER / Star-schema diagram (`docs/star_schema_diagram.md`, `docs/star_schema.svg`)
- [x] Python `pandas` cleaning script & Jupyter notebook (`python/`)
- [x] Oracle SQL scripts — DDL, SQL*Loader control file, ETL load, analytical queries, views & reconciliation (`sql/oracle/`)
- [x] Live interactive dashboard (`dashboard/index.html`) + complete Power BI kit (`powerbi/` — DAX, theme, build guide)
- [x] Data-quality report (`docs/data_quality_report.md`)
- [x] Insights summary (`docs/insights_summary.md`)
- [x] README & initialized local Git repository
- [x] Demo video storyboard & voiceover script (`docs/demo_video_script.md`)
- [ ] **Local desktop steps remaining (not available in this environment):**
  - Open & save final `.pbix` binary in **Power BI Desktop** using `powerbi/POWER_BI_BUILD_GUIDE.md`.
  - Push local git repo to your **GitHub remote** (`git remote add origin <your-url> && git push -u origin main`).
  - Record **demo video `.mp4`** using `docs/demo_video_script.md`.

---

## Push to GitHub

```bash
git remote add origin https://github.com/<your-username>/sales-performance-dashboard.git
git branch -M main
git push -u origin main
```

---

> **Transparency Note on Dataset & Environment:** The raw dataset (`data/raw/retail_sales_raw.csv`) is a reproducible synthetic dataset modeled on the Kaggle Superstore Retail CSV schema so the repository runs out-of-the-box with zero licensing/download friction. Because Python, Oracle DB, Power BI Desktop, and `ffmpeg` were not installed locally, the end-to-end ETL, star-schema loading, analytical queries, and `0.0000%` reconciliation checks were **actually executed and verified** using Node.js 24 + `node:sqlite` (`scripts/run_etl_and_verify.mjs`).
