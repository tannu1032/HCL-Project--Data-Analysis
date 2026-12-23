-- ============================================================================
-- 03_analytical_queries.sql
-- Analytical Oracle SQL queries demonstrating:
--   * Multi-table JOINs across FACT_SALES & all 4 dimensions
--   * GROUP BY, ROLLUP, HAVING aggregations
--   * Window functions: RANK(), DENSE_RANK(), ROW_NUMBER(), LAG(),
--     SUM() OVER (running total), AVG() OVER (3-month moving avg),
--     RATIO_TO_REPORT() (% contribution)
-- ============================================================================

-- 1. Executive KPI Snapshot
SELECT
    COUNT(*)                                           AS line_items,
    COUNT(DISTINCT f.order_id)                         AS total_orders,
    COUNT(DISTINCT f.customer_key)                     AS active_customers,
    SUM(f.quantity)                                    AS total_quantity,
    ROUND(SUM(f.sales_amount), 2)                      AS total_sales,
    ROUND(SUM(f.profit), 2)                            AS total_profit,
    ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2) AS profit_margin_pct,
    ROUND(SUM(f.sales_amount) / COUNT(DISTINCT f.order_id), 2) AS avg_order_value,
    ROUND(AVG(f.discount) * 100, 2)                    AS avg_discount_pct
FROM FACT_SALES f;

-- 2. Monthly Sales Trend with MoM Growth (LAG), 3-Month Moving Avg, and Running Total
WITH monthly AS (
    SELECT
        d.year_month,
        d.cal_year,
        d.cal_quarter,
        ROUND(SUM(f.sales_amount), 2) AS monthly_sales,
        ROUND(SUM(f.profit), 2)       AS monthly_profit,
        COUNT(DISTINCT f.order_id)    AS orders
    FROM FACT_SALES f
    JOIN DIM_DATE d ON f.date_key = d.date_key
    GROUP BY d.year_month, d.cal_year, d.cal_quarter
)
SELECT
    year_month,
    cal_year,
    cal_quarter,
    orders,
    monthly_sales,
    monthly_profit,
    LAG(monthly_sales) OVER (ORDER BY year_month) AS prev_month_sales,
    ROUND(
        (monthly_sales - LAG(monthly_sales) OVER (ORDER BY year_month)) * 100
        / NULLIF(LAG(monthly_sales) OVER (ORDER BY year_month), 0),
        2
    ) AS mom_growth_pct,
    ROUND(
        AVG(monthly_sales) OVER (
            ORDER BY year_month
            ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
        ),
        2
    ) AS moving_avg_3m,
    ROUND(
        SUM(monthly_sales) OVER (
            PARTITION BY cal_year
            ORDER BY year_month
        ),
        2
    ) AS ytd_cumulative_sales
FROM monthly
ORDER BY year_month;

-- 3. Year-over-Year (YoY) Performance with LAG()
WITH yearly AS (
    SELECT
        d.cal_year,
        ROUND(SUM(f.sales_amount), 2) AS sales,
        ROUND(SUM(f.profit), 2)       AS profit,
        COUNT(DISTINCT f.order_id)    AS orders
    FROM FACT_SALES f
    JOIN DIM_DATE d ON f.date_key = d.date_key
    GROUP BY d.cal_year
)
SELECT
    cal_year,
    sales,
    profit,
    orders,
    ROUND(profit * 100 / sales, 2) AS margin_pct,
    ROUND(
        (sales - LAG(sales) OVER (ORDER BY cal_year)) * 100
        / NULLIF(LAG(sales) OVER (ORDER BY cal_year), 0),
        2
    ) AS yoy_sales_growth_pct
FROM yearly
ORDER BY cal_year;

-- 4. Top 10 Products Overall (DENSE_RANK + % of Total via RATIO_TO_REPORT)
SELECT *
FROM (
    SELECT
        DENSE_RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS sales_rank,
        p.product_id,
        p.product_name,
        p.category,
        p.sub_category,
        SUM(f.quantity)                                       AS units_sold,
        ROUND(SUM(f.sales_amount), 2)                         AS total_sales,
        ROUND(SUM(f.profit), 2)                               AS total_profit,
        ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2)   AS margin_pct,
        ROUND(RATIO_TO_REPORT(SUM(f.sales_amount)) OVER () * 100, 2) AS pct_of_total_sales
    FROM FACT_SALES f
    JOIN DIM_PRODUCT p ON f.product_key = p.product_key
    GROUP BY p.product_id, p.product_name, p.category, p.sub_category
)
WHERE sales_rank <= 10
ORDER BY sales_rank;

-- 5. Top 3 Products per Region (Partitioned ROW_NUMBER)
WITH prod_region AS (
    SELECT
        g.region,
        p.product_name,
        p.category,
        ROUND(SUM(f.sales_amount), 2) AS sales,
        ROW_NUMBER() OVER (PARTITION BY g.region ORDER BY SUM(f.sales_amount) DESC) AS rn
    FROM FACT_SALES f
    JOIN DIM_GEOGRAPHY g ON f.geo_key = g.geo_key
    JOIN DIM_PRODUCT   p ON f.product_key = p.product_key
    GROUP BY g.region, p.product_name, p.category
)
SELECT region, rn AS region_rank, product_name, category, sales
FROM prod_region
WHERE rn <= 3
ORDER BY region, rn;

-- 6. Regional Performance with ROLLUP Subtotal & Market Share
SELECT
    NVL(g.region, 'ALL REGIONS')                          AS region,
    COUNT(DISTINCT f.order_id)                            AS orders,
    SUM(f.quantity)                                       AS units_sold,
    ROUND(SUM(f.sales_amount), 2)                         AS total_sales,
    ROUND(SUM(f.profit), 2)                               AS total_profit,
    ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2)   AS margin_pct,
    ROUND(AVG(f.discount) * 100, 2)                       AS avg_discount_pct
FROM FACT_SALES f
JOIN DIM_GEOGRAPHY g ON f.geo_key = g.geo_key
GROUP BY ROLLUP (g.region)
ORDER BY GROUPING(g.region), total_sales DESC;

-- 7. Category & Sub-Category Breakdown with ROLLUP
SELECT
    NVL(p.category, 'TOTAL')                              AS category,
    NVL(p.sub_category, 'SUBTOTAL')                       AS sub_category,
    ROUND(SUM(f.sales_amount), 2)                         AS total_sales,
    ROUND(SUM(f.profit), 2)                               AS total_profit,
    ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2)   AS margin_pct,
    ROUND(AVG(f.discount) * 100, 2)                       AS avg_discount_pct
FROM FACT_SALES f
JOIN DIM_PRODUCT p ON f.product_key = p.product_key
GROUP BY ROLLUP (p.category, p.sub_category)
ORDER BY GROUPING(p.category), p.category, GROUPING(p.sub_category), total_sales DESC;

-- 8. High-Value Repeat Customers (HAVING + RANK)
SELECT
    c.customer_id,
    c.customer_name,
    c.segment,
    COUNT(DISTINCT f.order_id)    AS order_count,
    ROUND(SUM(f.sales_amount), 2) AS lifetime_sales,
    ROUND(SUM(f.profit), 2)       AS lifetime_profit,
    RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS value_rank
FROM FACT_SALES f
JOIN DIM_CUSTOMER c ON f.customer_key = c.customer_key
GROUP BY c.customer_id, c.customer_name, c.segment
HAVING COUNT(DISTINCT f.order_id) >= 5
FETCH FIRST 15 ROWS ONLY;

-- 9. Discount Band Impact on Margin
SELECT
    CASE
        WHEN f.discount = 0    THEN '0% (No Discount)'
        WHEN f.discount <= 0.15 THEN '1% - 15%'
        WHEN f.discount <= 0.25 THEN '16% - 25%'
        ELSE '26%+ (Heavy)'
    END AS discount_band,
    COUNT(*)                                            AS line_items,
    ROUND(SUM(f.sales_amount), 2)                       AS total_sales,
    ROUND(SUM(f.profit), 2)                             AS total_profit,
    ROUND(SUM(f.profit) * 100 / SUM(f.sales_amount), 2) AS margin_pct
FROM FACT_SALES f
GROUP BY
    CASE
        WHEN f.discount = 0    THEN '0% (No Discount)'
        WHEN f.discount <= 0.15 THEN '1% - 15%'
        WHEN f.discount <= 0.25 THEN '16% - 25%'
        ELSE '26%+ (Heavy)'
    END
ORDER BY MIN(f.discount);
