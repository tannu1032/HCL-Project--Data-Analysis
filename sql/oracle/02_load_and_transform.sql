-- ============================================================================
-- 02_load_and_transform.sql
-- Loads STG_RETAIL_SALES into star-schema dimensions and FACT_SALES
-- Includes deduplication via ROW_NUMBER(), defensive reject logging,
-- MERGE upserts for idempotency, and ETL batch audit logging.
-- ============================================================================

DECLARE
    v_batch_id   AUD_ETL_LOG.batch_id%TYPE;
    v_stg_cnt    NUMBER := 0;
    v_rej_cnt    NUMBER := 0;
    v_fact_cnt   NUMBER := 0;
BEGIN
    INSERT INTO AUD_ETL_LOG (pipeline_name, status, notes)
    VALUES ('RETAIL_SALES_STAR_LOAD', 'RUNNING', 'Loading STG_RETAIL_SALES into DW star schema')
    RETURNING batch_id INTO v_batch_id;

    SELECT COUNT(*) INTO v_stg_cnt FROM STG_RETAIL_SALES;

    -- 1. Log any invalid rows still present in staging into AUD_ETL_REJECTS
    INSERT INTO AUD_ETL_REJECTS (
        batch_id, order_line_id, order_id, raw_order_date,
        raw_sales_amount, raw_quantity, reject_reason
    )
    SELECT
        v_batch_id,
        s.order_line_id,
        s.order_id,
        s.order_date,
        s.sales_amount,
        s.quantity,
        CASE
            WHEN s.order_date IS NULL THEN 'MISSING_ORDER_DATE'
            WHEN TO_DATE(s.order_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD') IS NULL
                THEN 'INVALID_ORDER_DATE'
            WHEN s.quantity IS NULL OR s.quantity <= 0 THEN 'NEGATIVE_OR_INVALID_QTY'
            WHEN s.sales_amount IS NULL OR s.sales_amount <= 0 THEN 'NEGATIVE_OR_ZERO_SALES'
        END AS reject_reason
    FROM STG_RETAIL_SALES s
    WHERE s.order_date IS NULL
       OR TO_DATE(s.order_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD') IS NULL
       OR s.quantity IS NULL OR s.quantity <= 0
       OR s.sales_amount IS NULL OR s.sales_amount <= 0;

    v_rej_cnt := SQL%ROWCOUNT;

    -- 2. Populate DIM_DATE (idempotent MERGE)
    MERGE INTO DIM_DATE tgt
    USING (
        SELECT DISTINCT
            TO_NUMBER(TO_CHAR(dt, 'YYYYMMDD')) AS date_key,
            dt                                  AS full_date,
            EXTRACT(YEAR FROM dt)               AS cal_year,
            'Q' || TO_CHAR(dt, 'Q')             AS cal_quarter,
            EXTRACT(MONTH FROM dt)              AS cal_month,
            TO_CHAR(dt, 'YYYY-MM')              AS year_month,
            TO_CHAR(dt, 'Mon', 'NLS_DATE_LANGUAGE=ENGLISH') AS month_name,
            TO_CHAR(dt, 'Dy',  'NLS_DATE_LANGUAGE=ENGLISH') AS day_of_week,
            CASE WHEN TO_CHAR(dt, 'D') IN ('1','7') THEN 'Y' ELSE 'N' END AS is_weekend
        FROM (
            SELECT TO_DATE(order_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD') AS dt
            FROM STG_RETAIL_SALES
            WHERE sales_amount > 0 AND quantity > 0
        )
        WHERE dt IS NOT NULL
    ) src
    ON (tgt.date_key = src.date_key)
    WHEN NOT MATCHED THEN
        INSERT (date_key, full_date, cal_year, cal_quarter, cal_month, year_month, month_name, day_of_week, is_weekend)
        VALUES (src.date_key, src.full_date, src.cal_year, src.cal_quarter, src.cal_month, src.year_month, src.month_name, src.day_of_week, src.is_weekend);

    -- 3. Populate DIM_CUSTOMER
    MERGE INTO DIM_CUSTOMER tgt
    USING (
        SELECT
            TRIM(NVL(customer_id, 'CUST-UNKNOWN')) AS customer_id,
            MAX(TRIM(NVL(customer_name, 'Guest / Unknown Customer'))) AS customer_name,
            MAX(INITCAP(TRIM(NVL(segment, 'Consumer')))) AS segment
        FROM STG_RETAIL_SALES
        WHERE sales_amount > 0 AND quantity > 0
        GROUP BY TRIM(NVL(customer_id, 'CUST-UNKNOWN'))
    ) src
    ON (tgt.customer_id = src.customer_id)
    WHEN MATCHED THEN
        UPDATE SET tgt.customer_name = src.customer_name, tgt.segment = src.segment
    WHEN NOT MATCHED THEN
        INSERT (customer_id, customer_name, segment)
        VALUES (src.customer_id, src.customer_name, src.segment);

    -- 4. Populate DIM_PRODUCT
    MERGE INTO DIM_PRODUCT tgt
    USING (
        SELECT
            TRIM(product_id) AS product_id,
            MAX(TRIM(NVL(product_name, 'Unknown Product'))) AS product_name,
            MAX(INITCAP(TRIM(category))) AS category,
            MAX(INITCAP(TRIM(sub_category))) AS sub_category
        FROM STG_RETAIL_SALES
        WHERE sales_amount > 0 AND quantity > 0
        GROUP BY TRIM(product_id)
    ) src
    ON (tgt.product_id = src.product_id)
    WHEN MATCHED THEN
        UPDATE SET tgt.product_name = src.product_name,
                   tgt.category     = src.category,
                   tgt.sub_category = src.sub_category
    WHEN NOT MATCHED THEN
        INSERT (product_id, product_name, category, sub_category)
        VALUES (src.product_id, src.product_name, src.category, src.sub_category);

    -- 5. Populate DIM_GEOGRAPHY
    MERGE INTO DIM_GEOGRAPHY tgt
    USING (
        SELECT DISTINCT
            INITCAP(TRIM(country)) AS country,
            INITCAP(TRIM(region))  AS region,
            UPPER(TRIM(state))     AS state,
            INITCAP(TRIM(city))    AS city
        FROM STG_RETAIL_SALES
        WHERE sales_amount > 0 AND quantity > 0
    ) src
    ON (
        tgt.country = src.country AND tgt.region = src.region
        AND tgt.state = src.state AND tgt.city = src.city
    )
    WHEN NOT MATCHED THEN
        INSERT (country, region, state, city)
        VALUES (src.country, src.region, src.state, src.city);

    -- 6. Load FACT_SALES (deduplicate by order_line_id with ROW_NUMBER())
    MERGE INTO FACT_SALES tgt
    USING (
        WITH dedup_stg AS (
            SELECT
                TRIM(s.order_line_id) AS order_line_id,
                TRIM(s.order_id)      AS order_id,
                TO_DATE(s.order_date, 'YYYY-MM-DD') AS od,
                NVL(TO_DATE(s.ship_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD'),
                    TO_DATE(s.order_date, 'YYYY-MM-DD')) AS sd,
                INITCAP(TRIM(s.ship_mode)) AS ship_mode,
                TRIM(NVL(s.customer_id, 'CUST-UNKNOWN')) AS customer_id,
                TRIM(s.product_id) AS product_id,
                INITCAP(TRIM(s.country)) AS country,
                INITCAP(TRIM(s.region))  AS region,
                UPPER(TRIM(s.state))     AS state,
                INITCAP(TRIM(s.city))    AS city,
                s.unit_price,
                s.quantity,
                LEAST(GREATEST(NVL(s.discount, 0), 0), 0.90) AS discount,
                s.sales_amount,
                NVL(s.profit, 0) AS profit,
                ROW_NUMBER() OVER (PARTITION BY TRIM(s.order_line_id) ORDER BY s.loaded_at DESC) AS rn
            FROM STG_RETAIL_SALES s
            WHERE TO_DATE(s.order_date DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD') IS NOT NULL
              AND s.quantity > 0
              AND s.sales_amount > 0
        )
        SELECT
            d.order_line_id,
            d.order_id,
            TO_NUMBER(TO_CHAR(d.od, 'YYYYMMDD')) AS date_key,
            dc.customer_key,
            dp.product_key,
            dg.geo_key,
            d.sd AS ship_date,
            d.ship_mode,
            GREATEST(d.sd - d.od, 0) AS ship_days,
            d.unit_price,
            d.quantity,
            d.discount,
            d.sales_amount,
            d.profit
        FROM dedup_stg d
        JOIN DIM_CUSTOMER  dc ON dc.customer_id = d.customer_id
        JOIN DIM_PRODUCT   dp ON dp.product_id  = d.product_id
        JOIN DIM_GEOGRAPHY dg ON dg.country = d.country
                             AND dg.region  = d.region
                             AND dg.state   = d.state
                             AND dg.city    = d.city
        WHERE d.rn = 1
    ) src
    ON (tgt.order_line_id = src.order_line_id)
    WHEN NOT MATCHED THEN
        INSERT (
            order_line_id, order_id, date_key, customer_key, product_key, geo_key,
            ship_date, ship_mode, ship_days, unit_price, quantity, discount,
            sales_amount, profit
        )
        VALUES (
            src.order_line_id, src.order_id, src.date_key, src.customer_key, src.product_key, src.geo_key,
            src.ship_date, src.ship_mode, src.ship_days, src.unit_price, src.quantity, src.discount,
            src.sales_amount, src.profit
        );

    v_fact_cnt := SQL%ROWCOUNT;

    UPDATE AUD_ETL_LOG
    SET ended_at         = SYSTIMESTAMP,
        stg_row_count    = v_stg_cnt,
        loaded_row_count = v_fact_cnt,
        reject_row_count = v_rej_cnt,
        status           = 'SUCCESS',
        notes            = 'Star-schema load completed successfully.'
    WHERE batch_id = v_batch_id;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE('ETL SUCCESS | Stg=' || v_stg_cnt || ' | Loaded=' || v_fact_cnt || ' | Rejected=' || v_rej_cnt);

EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        UPDATE AUD_ETL_LOG
        SET ended_at = SYSTIMESTAMP,
            status   = 'FAILED',
            notes    = SUBSTR(SQLERRM, 1, 500)
        WHERE batch_id = v_batch_id;
        COMMIT;
        RAISE;
END;
/
