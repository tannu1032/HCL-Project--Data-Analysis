# Demo Video Recording Script (3–4 Minutes)

> **Recording tip:** Use **OBS Studio** or Windows Game Bar (`Win + G`) at `1080p`, 30 fps. Record your screen walking through the repo, SQL scripts, interactive dashboard (`dashboard/index.html`), and/or Power BI Desktop `.pbix` once saved.

---

## Scene-by-Scene Storyboard

| Time | Scene | On-Screen Action | Voiceover Script |
|---|---|---|---|
| **0:00–0:30** | **Hook & Problem** | Show `README.md` + `docs/star_schema.svg` | *"Hi! This is my end-to-end Retail Sales Performance Dashboard project. Raw retail exports had duplicates, missing regions, negative amounts, and mixed date formats. I built a reproducible ETL, Oracle star-schema warehouse, and interactive BI dashboard with 0.00% reconciliation variance."* |
| **0:30–1:10** | **Data Cleaning & DQ Report** | Open `python/clean_sales_data.py` & `docs/data_quality_report.md` | *"Starting with 5,164 raw rows, the cleaning pipeline removes 164 duplicates, repairs 116 mixed dates, imputes 70 missing regions from state lookups, recomputes 44 blank or corrupt sales values, and quarantines 146 negative or invalid-date rows — leaving 4,854 clean rows at 94% retention."* |
| **1:10–1:55** | **Oracle SQL Star Schema & Window Functions** | Scroll through `sql/oracle/01_ddl_star_schema.sql`, `03_analytical_queries.sql`, `04_reporting_views.sql` | *"Next, the cleaned data lands in an Oracle star schema: FACT_SALES joined to DIM_DATE, DIM_CUSTOMER, DIM_PRODUCT, and DIM_GEOGRAPHY with foreign keys, check constraints, and indexes. Analytical queries use JOINs, ROLLUP, DENSE_RANK for Top 10 products, LAG for MoM/YoY growth, and a 3-month rolling average."* |
| **1:55–3:05** | **Live Dashboard Demo** | Open `dashboard/index.html` (or `.pbix`): click **Region = Central**, **Year = 2025**, toggle **Year/Quarter/Month**, drill **Region → Top States**, expand **Furniture** category | *"Here is the live dashboard showing 6 KPIs — $6.10M sales, $766.7K profit, 12.57% margin, 3,216 orders, $1,897 AOV, and 521 customers — plus 4 slicers. Filtering to Central immediately highlights our biggest insight: high 19.2% discounting drops margin to 5.4%. Toggling Month/Quarter/Year drills through the Q4 holiday peak, and expanding Furniture exposes negative margins in Tables and Bookcases."* |
| **3:05–3:40** | **Reconciliation & Insights Wrap-Up** | Switch to **Reconciliation & Data Quality** tab + show `docs/insights_summary.md` | *"Finally, the reconciliation tab confirms exact parity across cleaned CSV, SQL star schema, and dashboard: 4,854 rows and $6,100,264.24 — zero variance against the 0.1% threshold. Heavy 26%+ discounts wipe out $193K in profit, so capping Central discounts at 15% is the #1 actionable recommendation. Thanks for watching!"* |

---

## Pre-Recording Checklist
- [ ] Close unrelated browser tabs and desktop notifications
- [ ] Open `dashboard/index.html` at 100% zoom (`1920×1080` or `1280×720`)
- [ ] Verify audio levels with a 10-second mic check
- [ ] Reset all dashboard slicers before starting Scene 4
- [ ] Export final clip as `docs/demo_video.mp4` (and link it in `README.md`)
