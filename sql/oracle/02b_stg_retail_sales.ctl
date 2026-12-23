-- ============================================================================
-- 02b_stg_retail_sales.ctl
-- Oracle SQL*Loader Control File for loading cleaned retail CSV into staging
-- Run: sqlldr userid=user/pass@dsn control=sql/oracle/02b_stg_retail_sales.ctl
-- ============================================================================
OPTIONS (SKIP=1, ERRORS=100, DIRECT=FALSE)
LOAD DATA
INFILE '../../data/cleaned/retail_sales_cleaned.csv'
BADFILE '../../data/processed/stg_retail_sales.bad'
DISCARDFILE '../../data/processed/stg_retail_sales.dsc'
TRUNCATE
INTO TABLE STG_RETAIL_SALES
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
    order_line_id   CHAR(30),
    order_id        CHAR(30),
    order_date      CHAR(30),
    ship_date       CHAR(30),
    ship_mode       CHAR(40),
    ship_days       FILLER,
    customer_id     CHAR(30),
    customer_name   CHAR(120),
    segment         CHAR(40),
    country         CHAR(60),
    region          CHAR(40),
    state           CHAR(60),
    city            CHAR(80),
    product_id      CHAR(30),
    category        CHAR(50),
    sub_category    CHAR(50),
    product_name    CHAR(200),
    unit_price      DECIMAL EXTERNAL,
    quantity        INTEGER EXTERNAL,
    discount        DECIMAL EXTERNAL,
    sales_amount    DECIMAL EXTERNAL,
    profit          DECIMAL EXTERNAL,
    order_year      FILLER,
    order_quarter   FILLER,
    order_month     FILLER,
    year_month      FILLER,
    profit_margin_pct FILLER
)
