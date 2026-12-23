# Power BI Desktop Build Guide (`.pbix`)

> **Why no binary `.pbix` is pre-compiled in this repo?**  
> Power BI Desktop (`PBIDesktop.exe`) is a Windows GUI application that wasn't installed in the build environment. Rather than shipping a broken or empty placeholder binary, this folder provides a **complete, copy-paste-ready build kit**: custom JSON theme, full DAX measures library, star-schema instructions, and exact visual layout specs so you can produce the final `.pbix` in ~10 minutes.

---

## 1. Connect to Data Source (Two Supported Options)

### Option A — Connect to Oracle Database (Recommended for Full Pipeline)
1. Install **Oracle Data Provider / ODAC** or **Oracle Client** compatible with Power BI Desktop.
2. Open **Power BI Desktop → Get Data → Database → Oracle database**.
3. Enter your server/TNS/EZCONNECT string (e.g., `localhost:1521/XEPDB1`).
4. Choose **Import** mode and select these tables/views:
   - `FACT_SALES`
   - `DIM_DATE`
   - `DIM_CUSTOMER`
   - `DIM_PRODUCT`
   - `DIM_GEOGRAPHY`
   - *(Optional audit)* `VW_RECONCILIATION_CHECK`

### Option B — Connect Directly to Reconciled Star-Schema CSVs (Zero Setup)
1. **Home → Get Data → Text/CSV** and import these 5 files from `data/cleaned/`:
   - `fact_sales.csv`
   - `dim_date.csv`
   - `dim_customer.csv`
   - `dim_product.csv`
   - `dim_geography.csv`
2. Verify data types in Power Query:
   - `dim_date[full_date]` & `fact_sales[ship_date]` → **Date**
   - `sales_amount`, `profit`, `unit_price` → **Fixed Decimal / Currency**
   - `discount` → **Decimal Number (Percentage format)**
   - `quantity`, `date_key`, `customer_key`, `product_key`, `geo_key` → **Whole Number**

---

## 2. Configure the Star Schema (Model View)

Create **4 single-direction (`1:*`) relationships** flowing from each dimension into `fact_sales`:

| From (1 - Dimension) | To (* - Fact) | Cardinality | Cross-Filter |
|---|---|---|---|
| `dim_date[date_key]` | `fact_sales[date_key]` | One-to-Many (1:*) | Single |
| `dim_customer[customer_key]` | `fact_sales[customer_key]` | One-to-Many (1:*) | Single |
| `dim_product[product_key]` | `fact_sales[product_key]` | One-to-Many (1:*) | Single |
| `dim_geography[geo_key]` | `fact_sales[geo_key]` | One-to-Many (1:*) | Single |

Mark **`dim_date`** as the official Date Table:  
*Right-click `dim_date` → Mark as date table → select `full_date`.*

### Create Drill-Down Hierarchies
1. **Date Hierarchy** (`dim_date`): `cal_year` → `cal_quarter` → `month_name` → `full_date`
2. **Geography Hierarchy** (`dim_geography`): `region` → `state` → `city`
3. **Product Hierarchy** (`dim_product`): `category` → `sub_category` → `product_name`

---

## 3. Apply Theme & Create DAX Measures

1. **View → Themes → Browse for themes** → select `powerbi/theme_executive.json`.
2. **Home → Enter Data** → create an empty table named `_Measures` and load it.
3. Paste each measure from `powerbi/dax_measures.dax` into `_Measures`.

---

## 4. Build Dashboard Pages (16:9 Canvas — 1280 × 720)

### Page 1 — Executive Overview
- **Header bar**: Title *"Retail Sales Performance Dashboard (2023–2025)"* + last refresh subtitle.
- **Slicer Rail (Left or Top — 4 slicers, exceeds ≥ 3 requirement)**:
  1. `dim_geography[region]` — **Tile / Dropdown slicer** (East, West, Central, South)
  2. `dim_date[cal_year]` — **Tile / Between slicer** (2023, 2024, 2025)
  3. `dim_product[category]` — **Dropdown slicer** (Technology, Furniture, Office Supplies)
  4. `dim_customer[segment]` — **Dropdown slicer** (Consumer, Corporate, Home Office)
- **KPI Card Row (6 cards, exceeds ≥ 5 requirement)**:
  1. `Total Sales` → expected unfiltered **`$6,100,264.24`**
  2. `Total Profit` → **`$766,703.71`**
  3. `Profit Margin %` → **`12.57%`**
  4. `Total Orders` → **`3,216`**
  5. `Average Order Value` → **`$1,896.85`**
  6. `Active Customers` → **`521`**
- **Visual 1 (Top-Left, wide)**: *Line & Clustered Column Chart* — **Monthly Sales & Profit Trend**
  - X-Axis: **Date Hierarchy** (`Year → Quarter → Month`) for interactive drill-down!
  - Column Values: `Total Sales` | Line Values: `Total Profit` & `Rolling 3M Sales Avg`
- **Visual 2 (Top-Right)**: *Clustered Bar Chart* — **Regional Sales & Margin**
  - Y-Axis: **Geography Hierarchy** (`Region → State → City`) for drill-down!
  - X-Axis: `Total Sales` | Tooltips: `Total Profit`, `Profit Margin %`, `Avg Discount %`
  - Conditional color: `Profit Status Color`
- **Visual 3 (Bottom-Left)**: *Clustered Bar Chart* — **Top 10 Products by Sales**
  - Y-Axis: `dim_product[product_name]`
  - X-Axis: `Total Sales`
  - Visual-level filter: `Is Top 10 Product = 1` (or Top N = 10 by `Total Sales`)
- **Visual 4 (Bottom-Right)**: *Matrix Visual* — **Category → Sub-Category Drill-Down**
  - Rows: **Product Hierarchy** (`category` → `sub_category`)
  - Values: `Total Sales`, `Total Profit`, `Profit Margin %`, `Avg Discount %`

### Page 2 — Regional & Discount Deep Dive
- Filled Map / Bubble Map of `dim_geography[state]` sized by `Total Sales`, colored by `Profit Margin %`.
- Scatter Plot: X = `Avg Discount %`, Y = `Profit Margin %`, Bubble Size = `Total Sales`, Legend = `category`.
- Stacked Column Chart: Sales & Profit by `segment` and `ship_mode`.

### Page 3 — Data Quality & Reconciliation Audit
- Card visuals displaying `Fact Row Count` (**`4,854`**) and `Total Sales` (**`$6,100,264.24`**).
- Table showing CSV vs Oracle vs Power BI reconciliation proof (`0.0000%` variance — **PASS** vs `0.1%` threshold).

---

## 5. Verify Reconciliation & Save `.pbix`

Before saving, clear all slicers and verify:
- [ ] `Fact Row Count` = **`4,854`**
- [ ] `Total Sales` = **`$6,100,264.24`** (matches CSV & Oracle within **0.1%**)
- [ ] Top 1 product = **XeroMax High-Speed Copier (`$860,584.62`)**
- [ ] Peak month = **Dec 2025 (`$292,819.64`)**
- [ ] All 4 slicers cross-filter every visual cleanly
- [ ] Drill-down works on Date, Geography, and Product hierarchies
- [ ] **File → Save As →** `powerbi/RetailSalesPerformance.pbix`
