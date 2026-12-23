# Star-Schema & Pipeline Architecture Diagrams

## 1. Data Warehouse Star Schema (ER Diagram)

```mermaid
erDiagram
    DIM_DATE ||--o{ FACT_SALES : "date_key"
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_PRODUCT ||--o{ FACT_SALES : "product_key"
    DIM_GEOGRAPHY ||--o{ FACT_SALES : "geo_key"

    FACT_SALES {
        varchar order_line_id PK "Unique order line"
        varchar order_id "Business order ID"
        int date_key FK "YYYYMMDD"
        int customer_key FK "Surrogate key"
        int product_key FK "Surrogate key"
        int geo_key FK "Surrogate key"
        date ship_date
        varchar ship_mode
        int ship_days "Derived (>= 0)"
        number unit_price
        int quantity "Check > 0"
        number discount "0.00 to 0.90"
        number sales_amount "Check > 0"
        number profit
    }

    DIM_DATE {
        int date_key PK "YYYYMMDD"
        date full_date UK
        int cal_year "2023-2025"
        varchar cal_quarter "Q1-Q4"
        int cal_month "1-12"
        varchar year_month "YYYY-MM"
        varchar month_name "Jan-Dec"
        varchar day_of_week "Mon-Sun"
        char is_weekend "Y/N"
    }

    DIM_CUSTOMER {
        int customer_key PK "Identity"
        varchar customer_id UK
        varchar customer_name
        varchar segment "Consumer/Corporate/Home Office"
    }

    DIM_PRODUCT {
        int product_key PK "Identity"
        varchar product_id UK
        varchar product_name
        varchar category "Tech/Furniture/Office"
        varchar sub_category
    }

    DIM_GEOGRAPHY {
        int geo_key PK "Identity"
        varchar country
        varchar region "West/East/Central/South"
        varchar state
        varchar city
    }
```

> A standalone SVG rendering is also saved at [star_schema.svg](star_schema.svg) for GitHub previews or slide decks.

---

## 2. End-to-End ETL & Reconciliation Architecture

```mermaid
flowchart LR
    A["Raw Kaggle-Schema CSV<br/>(5,164 rows)"] --> B["Python pandas / ETL<br/>Clean, Dedup, Parse Dates<br/>Impute & Quarantine"]
    B --> C["rejected_rows.csv<br/>(146 quarantined + 164 dups)"]
    B --> D["Cleaned Star-Schema CSVs<br/>(4,854 fact rows)"]
    D --> E["Oracle SQL DW<br/>STG -> MERGE -> FACT & DIMs<br/>Views & Window Functions"]
    E --> F["Reconciliation Gate<br/>Row Count + Sales ±0.1%<br/>PASS: 0.0000% variance"]
    F --> G["Power BI (.pbix)<br/>& Offline HTML Dashboard<br/>6+ KPIs • 4 Slicers • Drill-Down"]
```
