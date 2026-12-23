-- ============================================================================
-- 04_reporting_views.sql
-- Power BI-ready Oracle Reporting Views
-- ============================================================================

-- 1. Wide denormalized detail view (ideal for direct Power BI Import if desired)
CREATE OR REPLACE VIEW VW_SALES_DETAIL AS
SELECT
    f.order_line_id,
    f.order_id,
    d.full_date      AS order_date,
    d.cal_year       AS order_year,
    d.cal_quarter    AS order_quarter,
    d.cal_month      AS order_month,
    d.month_name,
    d.year_month,
    f.ship_date,
    f.ship_mode,
    f.ship_days,
    c.customer_id,
    c.customer_name,
    c.segment,
    g.country,
    g.region,
    g.state,
    g.city,
    p.product_id,
    p.category,
    p.sub_category,
    p.product_name,
    f.unit_price,
    f.quantity,
    f.discount,
    f.sales_amount,
    f.profit,
    ROUND(f.profit * 100 / NULLIF(f.sales_amount, 0), 2) AS profit_margin_pct
FROM FACT_SALES f
JOIN DIM_DATE      d ON f.date_key     = d.date_key
JOIN DIM_CUSTOMER  c ON f.customer_key = c.customer_key
JOIN DIM_PRODUCT   p ON f.product_key  = p.product_key
JOIN DIM_GEOGRAPHY g ON f.geo_key      = g.geo_key;

-- 2. Executive KPI Summary View
CREATE OR REPLACE VIEW VW_KPI_SUMMARY AS
SELECT
    COUNT(*)                                            AS total_line_items,
    COUNT(DISTINCT order_id)                            AS total_orders,
    COUNT(DISTINCT customer_key)                        AS active_customers,
    SUM(quantity)                                       AS total_quantity,
    ROUND(SUM(sales_amount), 2)                         AS total_sales,
    ROUND(SUM(profit), 2)                               AS total_profit,
    ROUND(SUM(profit) * 100 / SUM(sales_amount), 2)     AS profit_margin_pct,
    ROUND(SUM(sales_amount) / COUNT(DISTINCT order_id), 2) AS avg_order_value,
    ROUND(AVG(discount) * 100, 2)                       AS avg_discount_pct
FROM FACT_SALES;

-- 3. Monthly Trend View (with MoM % and 3-month rolling average)
CREATE OR REPLACE VIEW VW_MONTHLY_TREND AS
WITH m AS (
    SELECT
        d.year_month,
        d.cal_year,
        d.cal_quarter,
        d.cal_month,
        ROUND(SUM(f.sales_amount), 2) AS total_sales,
        ROUND(SUM(f.profit), 2)       AS total_profit,
        COUNT(DISTINCT f.order_id)    AS total_orders,
        SUM(f.quantity)               AS total_quantity
    FROM FACT_SALES f
    JOIN DIM_DATE d ON f.date_key = d.date_key
    GROUP BY d.year_month, d.cal_year, d.cal_quarter, d.cal_month
)
SELECT
    year_month,
    cal_year,
    cal_quarter,
    cal_month,
    total_sales,
    total_profit,
    total_orders,
    total_quantity,
    ROUND(AVG(total_sales) OVER (ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3m,
    ROUND((total_sales - LAG(total_sales) OVER (ORDER BY year_month)) * 100
          / NULLIF(LAG(total_sales) OVER (ORDER BY year_month), 0), 2) AS mom_growth_pct
FROM m;

-- 4. Regional Performance View
CREATE OR REPLACE VIEW VW_REGIONAL_PERFORMANCE AS
SELECT
    g.region,
    g.state,
    COUNT(DISTINCT f.order_id)                          AS total_orders,
    SUM(f.quantity)                                     AS total_quantity,
    ROUND(SUM(f.sales_amount), 2)                       AS total_sales,
    ROUND(SUM(f.profit), 2)                             AS total_profit,
    ROUND(AVG(f.discount) * 100, 2)                     AS avg_discount_pct,
    ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2) AS profit_margin_pct
FROM FACT_SALES f
JOIN DIM_GEOGRAPHY g ON f.geo_key = g.geo_key
GROUP BY g.region, g.state;

-- 5. Top 10 Products View
CREATE OR REPLACE VIEW VW_TOP_PRODUCTS AS
SELECT *
FROM (
    SELECT
        DENSE_RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS sales_rank,
        p.product_id,
        p.product_name,
        p.category,
        p.sub_category,
        SUM(f.quantity)                                       AS total_quantity,
        ROUND(SUM(f.sales_amount), 2)                         AS total_sales,
        ROUND(SUM(f.profit), 2)                               AS total_profit,
        ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2)   AS profit_margin_pct
    FROM FACT_SALES f
    JOIN DIM_PRODUCT p ON f.product_key = p.product_key
    GROUP BY p.product_id, p.product_name, p.category, p.sub_category
)
WHERE sales_rank <= 10;

-- 6. Cross-Layer Reconciliation View
CREATE OR REPLACE VIEW VW_RECONCILIATION_CHECK AS
WITH stg AS (
    SELECT COUNT(*) AS row_cnt, ROUND(SUM(sales_amount), 2) AS total_sales
    FROM STG_RETAIL_SALES
    WHERE sales_amount > 0 AND quantity > 0
      AND TO_DATE(order_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD') IS NOT NULL
),
dw AS (
    SELECT COUNT(*) AS row_cnt, ROUND(SUM(sales_amount), 2) AS total_sales
    FROM FACT_SALES
)
SELECT
    stg.row_cnt                                    AS stg_row_count,
    dw.row_cnt                                     AS fact_row_count,
    stg.total_sales                                AS stg_total_sales,
    dw.total_sales                                 AS fact_total_sales,
    ROUND(ABS(stg.total_sales - dw.total_sales), 2) AS abs_variance,
    ROUND(ABS(stg.total_sales - dw.total_sales) * 100 / NULLIF(stg.total_sales, 0), 4) AS pct_variance,
    CASE
        WHEN stg.row_cnt = dw.row_cnt
         AND ABS(stg.total_sales - dw.total_sales) * 100 / NULLIF(stg.total_sales, 0) <= 0.1
        THEN 'PASS'
        ELSE 'FAIL'
    END AS recon_status
FROM stg, dw;
