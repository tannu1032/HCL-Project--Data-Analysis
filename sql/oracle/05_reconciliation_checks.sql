-- ============================================================================
-- 05_reconciliation_checks.sql
-- Post-load data integrity & reconciliation suite (CSV / Staging vs Oracle DW)
-- Acceptance Criterion: total sales matches within 0.1%
-- ============================================================================

-- Check 1: Row counts and total sales reconciliation (Staging vs FACT_SALES)
SELECT * FROM VW_RECONCILIATION_CHECK;

-- Check 2: Star-schema table counts
SELECT 'STG_RETAIL_SALES' AS table_name, COUNT(*) AS row_count FROM STG_RETAIL_SALES
UNION ALL SELECT 'AUD_ETL_REJECTS', COUNT(*) FROM AUD_ETL_REJECTS
UNION ALL SELECT 'DIM_DATE',        COUNT(*) FROM DIM_DATE
UNION ALL SELECT 'DIM_CUSTOMER',    COUNT(*) FROM DIM_CUSTOMER
UNION ALL SELECT 'DIM_PRODUCT',     COUNT(*) FROM DIM_PRODUCT
UNION ALL SELECT 'DIM_GEOGRAPHY',   COUNT(*) FROM DIM_GEOGRAPHY
UNION ALL SELECT 'FACT_SALES',      COUNT(*) FROM FACT_SALES;

-- Check 3: Zero duplicate order_line_id in FACT_SALES (expect 0 rows)
SELECT order_line_id, COUNT(*) AS dup_cnt
FROM FACT_SALES
GROUP BY order_line_id
HAVING COUNT(*) > 1;

-- Check 4: Zero negative or zero sales / quantities in FACT_SALES (expect 0)
SELECT COUNT(*) AS bad_metric_rows
FROM FACT_SALES
WHERE sales_amount <= 0 OR quantity <= 0 OR discount < 0 OR discount > 0.90;

-- Check 5: Zero orphan foreign keys (expect all 0)
SELECT
    SUM(CASE WHEN d.date_key     IS NULL THEN 1 ELSE 0 END) AS orphan_dates,
    SUM(CASE WHEN c.customer_key IS NULL THEN 1 ELSE 0 END) AS orphan_customers,
    SUM(CASE WHEN p.product_key  IS NULL THEN 1 ELSE 0 END) AS orphan_products,
    SUM(CASE WHEN g.geo_key      IS NULL THEN 1 ELSE 0 END) AS orphan_geos
FROM FACT_SALES f
LEFT JOIN DIM_DATE      d ON f.date_key     = d.date_key
LEFT JOIN DIM_CUSTOMER  c ON f.customer_key = c.customer_key
LEFT JOIN DIM_PRODUCT   p ON f.product_key  = p.product_key
LEFT JOIN DIM_GEOGRAPHY g ON f.geo_key      = g.geo_key;
