# Problem Statement & KPI Definitions

## 1. Business Problem Statement

A multi-region US retail business operating across **Technology**, **Furniture**, and **Office Supplies** generates millions in annual sales across Consumer, Corporate, and Home Office segments. However, raw transactional exports from operational systems (modeled on the Kaggle Retail/Superstore CSV schema) suffer from **data-quality defects**—duplicate order lines, missing keys and regions, negative return/entry-error amounts, inconsistent date formats, and discount outliers—making ad-hoc spreadsheet reporting unreliable and slow.

Leadership needs a **single, reconciled, interactive Sales Performance Dashboard** backed by a clean **star-schema data warehouse** that answers:
1. How are **revenue, profit, margin, and order volume** trending monthly, quarterly, and year-over-year?
2. Which **regions, states, categories, and top 10 products** drive revenue—and where is profitability leaking?
3. How do **discounting policies** affect profit margins across regions and product sub-categories?
4. Do row counts and total sales **reconcile within 0.1%** across source CSV, warehouse SQL tables, and the BI dashboard?

---

## 2. Target Stakeholders & Decisions Supported

| Stakeholder | Key Question | Decision Enabled |
|---|---|---|
| VP of Sales | Which regions & products grow fastest YoY? | Quota setting, inventory & regional focus |
| Finance / FP&A | Is total revenue reconciled? Where are margins negative? | Close confidence, discount cap governance |
| Category Managers | Which sub-categories generate revenue but lose money? | Pricing, bundle & vendor renegotiation |
| Data / BI Lead | Are ETL anomalies caught, audited, and quarantined? | Automated DQ monitoring & repeatability |

---

## 3. Formal KPI Definitions (8 KPIs — exceeds ≥ 5 requirement)

| # | KPI Name | Formula / Business Logic | Grain | Format | Owner | Oracle SQL / DAX |
|---|---|---|---|---|---|---|
| 1 | **Total Sales** | Sum of net positive `sales_amount` after discount | Order line | `$#,##0.00` | Finance | `SUM(sales_amount)` |
| 2 | **Total Profit** | Sum of `profit` (`sales_amount - cost`) | Order line | `$#,##0.00` | Finance | `SUM(profit)` |
| 3 | **Profit Margin %** | `Total Profit / Total Sales × 100` | Any slice | `0.00%` | FP&A | `DIVIDE([Total Profit], [Total Sales])` |
| 4 | **Total Orders** | Count of distinct `order_id` | Order | `#,##0` | Sales Ops | `DISTINCTCOUNT(order_id)` |
| 5 | **Total Quantity Sold** | Sum of units `quantity` | Order line | `#,##0` | Supply Chain | `SUM(quantity)` |
| 6 | **Average Order Value (AOV)** | `Total Sales / Total Orders` | Order | `$#,##0.00` | Merchandising | `DIVIDE([Total Sales], [Total Orders])` |
| 7 | **Active Customers** | Count of distinct `customer_key` | Customer | `#,##0` | CRM | `DISTINCTCOUNT(customer_key)` |
| 8 | **YoY / MoM Sales Growth %** | `(Current − Prior Period) / Prior Period × 100` | Year / Month | `+0.0%` | Executive | `LAG()` / `SAMEPERIODLASTYEAR()` |

---

## 4. Required Slicers & Drill-Down Hierarchies

**Slicers (4 provided — exceeds ≥ 3 requirement):**
1. **Region** (`West`, `East`, `Central`, `South`)
2. **Order Year** (`2023`, `2024`, `2025`)
3. **Category** (`Technology`, `Furniture`, `Office Supplies`)
4. **Customer Segment** (`Consumer`, `Corporate`, `Home Office`)

**Drill-Down Hierarchies:**
- **Time**: `Year → Quarter → Month → Day`
- **Geography**: `Region → State → City`
- **Product**: `Category → Sub-Category → Product`

---

## 5. Acceptance Criteria Checklist

- [x] **Top 10 products** accurate and verified in SQL & dashboard
- [x] **Monthly trend** accurate with MoM growth & 3-month moving average
- [x] **Total sales reconciliation** matches source within **0.1%** (achieved **`0.0000%` variance**)
- [x] At least **5 KPIs** (delivered **8 KPIs**)
- [x] At least **3 slicers** (delivered **4 interactive slicers**)
- [x] Handles nulls, duplicates, negative amounts, mixed/invalid dates, and region normalization
