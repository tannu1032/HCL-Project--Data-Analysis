#!/usr/bin/env python3
"""
Retail Sales Data Cleaning, Star-Schema Export & Reconciliation Pipeline (pandas)

Handles real-world Kaggle retail/Superstore CSVs as well as the included
reproducible dataset (data/raw/retail_sales_raw.csv).

Cleaning stages:
  1. Ingest & standardize column names (with Kaggle Superstore alias mapping)
  2. Profile raw dataset (nulls, duplicates, negatives, date issues, outliers)
  3. Trim whitespace & normalize casing (region, category, segment, ship_mode)
  4. Remove exact duplicate rows & business-key (order_line_id) duplicates
  5. Parse mixed date formats (YYYY-MM-DD, DD/MM/YYYY, MM-DD-YYYY, DD-Mon-YYYY);
     quarantine blank/invalid dates
  6. Numeric coercion & recomputation for blank/corrupt sales_amount where possible;
     quarantine negative sales_amount and negative quantity (returns/errors)
  7. Impute missing region via state lookup, missing product_name via product_id lookup,
     and missing customer_id as 'CUST-UNKNOWN'
  8. Normalize discount outliers (> 1.0 scaled by 100 when in [1, 100], else capped/flagged)
  9. Export cleaned flat CSV, quarantine/reject CSV, and star-schema dimension/fact CSVs
 10. Optional direct load into Oracle Database via python-oracledb (--load-oracle)
 11. Reconcile row counts & total sales against cleaned source within 0.1% tolerance

Usage:
  python python/clean_sales_data.py
  python python/clean_sales_data.py --input data/raw/retail_sales_raw.csv --output-dir data
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Dict, Optional, Tuple

import numpy as np
import pandas as pd

# Mapping from common Kaggle Superstore / Retail CSV column names to canonical schema
COLUMN_ALIASES: Dict[str, str] = {
    "row id": "order_line_id",
    "row_id": "order_line_id",
    "order id": "order_id",
    "order date": "order_date",
    "ship date": "ship_date",
    "ship mode": "ship_mode",
    "customer id": "customer_id",
    "customer name": "customer_name",
    "sub-category": "sub_category",
    "sub category": "sub_category",
    "product id": "product_id",
    "product name": "product_name",
    "sales": "sales_amount",
    "unit price": "unit_price",
}

STATE_TO_REGION: Dict[str, str] = {
    "CA": "West", "WA": "West", "OR": "West", "CO": "West", "AZ": "West",
    "NV": "West", "UT": "West", "ID": "West", "MT": "West", "WY": "West",
    "NM": "West", "AK": "West", "HI": "West",
    "NY": "East", "PA": "East", "MA": "East", "NJ": "East", "VA": "East",
    "MD": "East", "CT": "East", "ME": "East", "NH": "East", "VT": "East",
    "RI": "East", "DE": "East", "DC": "East", "WV": "East",
    "TX": "Central", "IL": "Central", "MI": "Central", "MN": "Central",
    "OH": "Central", "WI": "Central", "IN": "Central", "MO": "Central",
    "IA": "Central", "KS": "Central", "NE": "Central", "ND": "Central",
    "SD": "Central", "OK": "Central",
    "FL": "South", "GA": "South", "NC": "South", "TN": "South", "LA": "South",
    "SC": "South", "AL": "South", "MS": "South", "KY": "South", "AR": "South",
}

MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

TOLERANCE_PCT = 0.1  # Acceptance criterion: total sales matches within 0.1%


def standardize_columns(df: pd.DataFrame) -> pd.DataFrame:
    cleaned = []
    for col in df.columns:
        key = col.strip().lower()
        key = COLUMN_ALIASES.get(key, re.sub(r"[\s\-]+", "_", key))
        cleaned.append(key)
    df = df.copy()
    df.columns = cleaned
    return df


def parse_mixed_date(val: object) -> Tuple[Optional[str], str]:
    """
    Parse dates across ISO (YYYY-MM-DD), DMY (DD/MM/YYYY), MDY (MM-DD-YYYY),
    and DD-Mon-YYYY formats. Returns (iso_yyyy_mm_dd_or_None, status_tag).
    """
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None, "missing"
    s = str(val).strip()
    if not s:
        return None, "missing"

    # ISO: YYYY-MM-DD
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        try:
            dt = datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            return dt.strftime("%Y-%m-%d"), "iso"
        except ValueError:
            return None, "invalid"

    # DD/MM/YYYY
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", s)
    if m:
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if mo > 12 and 1 <= d <= 12:
            d, mo = mo, d  # Swap if obviously MM/DD/YYYY
        try:
            dt = datetime(y, mo, d)
            return dt.strftime("%Y-%m-%d"), "reformatted"
        except ValueError:
            return None, "invalid"

    # MM-DD-YYYY
    m = re.fullmatch(r"(\d{2})-(\d{2})-(\d{4})", s)
    if m:
        mo, d, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if mo > 12 and 1 <= d <= 12:
            d, mo = mo, d
        try:
            dt = datetime(y, mo, d)
            return dt.strftime("%Y-%m-%d"), "reformatted"
        except ValueError:
            return None, "invalid"

    # DD-Mon-YYYY
    m = re.fullmatch(r"(\d{1,2})-([A-Za-z]{3})-(\d{4})", s)
    if m:
        d = int(m.group(1))
        mo = MONTH_MAP.get(m.group(2).lower())
        y = int(m.group(3))
        if mo:
            try:
                dt = datetime(y, mo, d)
                return dt.strftime("%Y-%m-%d"), "reformatted"
            except ValueError:
                return None, "invalid"

    return None, "invalid"


def clean_sales_pipeline(input_path: Path, output_dir: Path) -> Dict:
    print(f"[1/6] Loading raw CSV: {input_path}")
    raw_df = pd.read_csv(input_path, dtype=str, keep_default_na=False)
    df = standardize_columns(raw_df)
    raw_row_count = len(df)

    # Raw profiling snapshot before any mutation
    raw_nulls = {
        col: int((df[col].astype(str).str.strip() == "").sum())
        for col in df.columns
    }
    raw_exact_dups = int(df.duplicated(keep="first").sum())

    # Trim whitespace on all string columns
    for col in df.columns:
        df[col] = df[col].astype(str).str.strip()

    # Coerce raw sales for baseline raw total (ignoring blank/non-numeric strings)
    raw_sales_numeric = pd.to_numeric(df["sales_amount"], errors="coerce")
    raw_sales_sum_all = float(raw_sales_numeric.sum(skipna=True))
    raw_sales_sum_positive = float(raw_sales_numeric[raw_sales_numeric > 0].sum())

    # Step 2: Remove exact duplicate rows
    before_dedup = len(df)
    df = df.drop_duplicates(keep="first").copy()
    exact_dups_removed = before_dedup - len(df)

    # Remove business-key duplicates (keep first valid line per order_line_id)
    before_bk_dedup = len(df)
    df = df.drop_duplicates(subset=["order_line_id"], keep="first").copy()
    bk_dups_removed = before_bk_dedup - len(df)

    # Step 3: Normalize text casing & region
    region_casing_fixed = int(
        ((df["region"] != "") & (df["region"] != df["region"].str.title())).sum()
    )
    df["region"] = df["region"].str.title()
    df["category"] = df["category"].str.title()
    df["segment"] = df["segment"].str.title()
    df["ship_mode"] = df["ship_mode"].str.title()

    # Impute missing region via state lookup
    missing_region_mask = df["region"] == ""
    df.loc[missing_region_mask, "region"] = (
        df.loc[missing_region_mask, "state"].str.upper().map(STATE_TO_REGION).fillna("Unknown")
    )
    regions_imputed = int(missing_region_mask.sum())

    # Impute missing product_name via product_id lookup
    prod_lookup = (
        df[df["product_name"] != ""]
        .drop_duplicates(subset=["product_id"])
        .set_index("product_id")["product_name"]
        .to_dict()
    )
    missing_prod_mask = df["product_name"] == ""
    df.loc[missing_prod_mask, "product_name"] = (
        df.loc[missing_prod_mask, "product_id"].map(prod_lookup).fillna("Unknown Product")
    )
    products_imputed = int(missing_prod_mask.sum())

    # Impute missing customer_id & customer_name
    missing_cust_mask = df["customer_id"] == ""
    df.loc[missing_cust_mask, "customer_id"] = "CUST-UNKNOWN"
    df.loc[missing_cust_mask & (df["customer_name"] == ""), "customer_name"] = "Guest / Unknown Customer"
    customers_imputed = int(missing_cust_mask.sum())

    # Step 4: Date parsing & validation
    od_parsed = df["order_date"].apply(parse_mixed_date)
    df["order_date_iso"] = od_parsed.apply(lambda t: t[0])
    df["order_date_status"] = od_parsed.apply(lambda t: t[1])

    sd_parsed = df["ship_date"].apply(parse_mixed_date)
    df["ship_date_iso"] = sd_parsed.apply(lambda t: t[0])

    dates_reformatted = int((df["order_date_status"] == "reformatted").sum())
    dates_missing = int((df["order_date_status"] == "missing").sum())
    dates_invalid = int((df["order_date_status"] == "invalid").sum())

    # Step 5: Numeric parsing, discount normalization & negative quarantine
    df["unit_price_num"] = pd.to_numeric(df["unit_price"], errors="coerce")
    df["qty_num"] = pd.to_numeric(df["quantity"], errors="coerce")
    df["discount_num"] = pd.to_numeric(df["discount"], errors="coerce").fillna(0.0)
    df["sales_num"] = pd.to_numeric(df["sales_amount"], errors="coerce")
    df["profit_num"] = pd.to_numeric(df["profit"], errors="coerce")

    # Discount outlier normalization (e.g. 15.0 or 20.0 entered as whole %, 1.5/2.0 capped)
    disc_pct_scaled = (df["discount_num"] >= 10.0) & (df["discount_num"] <= 100.0)
    disc_extreme = (df["discount_num"] > 1.0) & (~disc_pct_scaled)
    discount_outliers_fixed = int((disc_pct_scaled | disc_extreme).sum())
    df.loc[disc_pct_scaled, "discount_num"] = df.loc[disc_pct_scaled, "discount_num"] / 100.0
    df.loc[disc_extreme, "discount_num"] = 0.0
    df["discount_num"] = df["discount_num"].clip(0.0, 0.90)

    # Recompute blank/corrupt sales_amount where unit_price & positive qty exist
    corrupt_or_blank_sales = df["sales_num"].isna()
    recompute_mask = corrupt_or_blank_sales & df["unit_price_num"].notna() & (df["qty_num"] > 0)
    df.loc[recompute_mask, "sales_num"] = (
        df.loc[recompute_mask, "unit_price_num"]
        * df.loc[recompute_mask, "qty_num"]
        * (1.0 - df.loc[recompute_mask, "discount_num"])
    ).round(2)
    sales_recomputed = int(recompute_mask.sum())

    # Identify quarantine reasons (priority order)
    reasons = pd.Series("", index=df.index)
    reasons = reasons.mask((reasons == "") & (df["order_date_status"] == "missing"), "MISSING_ORDER_DATE")
    reasons = reasons.mask((reasons == "") & (df["order_date_status"] == "invalid"), "INVALID_ORDER_DATE")
    reasons = reasons.mask((reasons == "") & (df["qty_num"].isna() | (df["qty_num"] <= 0)), "NEGATIVE_OR_INVALID_QTY")
    reasons = reasons.mask((reasons == "") & (df["sales_num"].isna()), "UNRECOVERABLE_SALES")
    reasons = reasons.mask((reasons == "") & (df["sales_num"] <= 0), "NEGATIVE_OR_ZERO_SALES")

    df["reject_reason"] = reasons
    rejects_df = df[df["reject_reason"] != ""].copy()
    clean_df = df[df["reject_reason"] == ""].copy()

    # Finalize clean columns & derived attributes
    clean_df["order_date"] = clean_df["order_date_iso"]
    clean_df["ship_date"] = clean_df["ship_date_iso"].fillna(clean_df["order_date_iso"])
    clean_df["unit_price"] = clean_df["unit_price_num"].round(2)
    clean_df["quantity"] = clean_df["qty_num"].astype(int)
    clean_df["discount"] = clean_df["discount_num"].round(4)
    clean_df["sales_amount"] = clean_df["sales_num"].round(2)
    clean_df["profit"] = clean_df["profit_num"].fillna(0.0).round(2)

    dt_order = pd.to_datetime(clean_df["order_date"])
    dt_ship = pd.to_datetime(clean_df["ship_date"])
    clean_df["ship_days"] = (dt_ship - dt_order).dt.days.clip(lower=0)
    clean_df["order_year"] = dt_order.dt.year
    clean_df["order_quarter"] = "Q" + dt_order.dt.quarter.astype(str)
    clean_df["order_month"] = dt_order.dt.month
    clean_df["year_month"] = dt_order.dt.strftime("%Y-%m")
    clean_df["date_key"] = dt_order.dt.strftime("%Y%m%d").astype(int)
    clean_df["profit_margin_pct"] = np.where(
        clean_df["sales_amount"] > 0,
        (clean_df["profit"] / clean_df["sales_amount"] * 100).round(2),
        0.0,
    )

    # Export directories
    cleaned_dir = output_dir / "cleaned"
    processed_dir = output_dir / "processed"
    cleaned_dir.mkdir(parents=True, exist_ok=True)
    processed_dir.mkdir(parents=True, exist_ok=True)

    # Build Star Schema tables
    print("[2/6] Building star-schema dimension & fact tables")
    dim_date = (
        clean_df[["date_key", "order_date", "order_year", "order_quarter", "order_month", "year_month"]]
        .drop_duplicates()
        .sort_values("date_key")
        .rename(columns={
            "order_date": "full_date",
            "order_year": "cal_year",
            "order_quarter": "cal_quarter",
            "order_month": "cal_month",
        })
    )
    dim_date["month_name"] = pd.to_datetime(dim_date["full_date"]).dt.strftime("%b")
    dim_date["day_of_week"] = pd.to_datetime(dim_date["full_date"]).dt.strftime("%a")
    dim_date["is_weekend"] = pd.to_datetime(dim_date["full_date"]).dt.dayofweek.isin([5, 6]).map({True: "Y", False: "N"})

    dim_customer = (
        clean_df[["customer_id", "customer_name", "segment"]]
        .drop_duplicates(subset=["customer_id"])
        .sort_values("customer_id")
        .reset_index(drop=True)
    )
    dim_customer.insert(0, "customer_key", np.arange(1, len(dim_customer) + 1))

    dim_product = (
        clean_df[["product_id", "product_name", "category", "sub_category"]]
        .drop_duplicates(subset=["product_id"])
        .sort_values("product_id")
        .reset_index(drop=True)
    )
    dim_product.insert(0, "product_key", np.arange(1, len(dim_product) + 1))

    dim_geography = (
        clean_df[["country", "region", "state", "city"]]
        .drop_duplicates()
        .sort_values(["region", "state", "city"])
        .reset_index(drop=True)
    )
    dim_geography.insert(0, "geo_key", np.arange(1, len(dim_geography) + 1))

    fact_sales = (
        clean_df.merge(dim_customer[["customer_key", "customer_id"]], on="customer_id", how="left")
        .merge(dim_product[["product_key", "product_id"]], on="product_id", how="left")
        .merge(dim_geography[["geo_key", "country", "region", "state", "city"]],
               on=["country", "region", "state", "city"], how="left")
    )
    fact_sales = fact_sales[[
        "order_line_id", "order_id", "date_key", "customer_key", "product_key", "geo_key",
        "ship_date", "ship_mode", "ship_days", "unit_price", "quantity", "discount",
        "sales_amount", "profit"
    ]].copy()

    # Export CSVs
    print("[3/6] Writing cleaned CSVs and quarantine logs")
    flat_cols = [
        "order_line_id", "order_id", "order_date", "ship_date", "ship_mode", "ship_days",
        "customer_id", "customer_name", "segment", "country", "region", "state", "city",
        "product_id", "category", "sub_category", "product_name",
        "unit_price", "quantity", "discount", "sales_amount", "profit",
        "order_year", "order_quarter", "order_month", "year_month", "profit_margin_pct"
    ]
    clean_df[flat_cols].to_csv(cleaned_dir / "retail_sales_cleaned.csv", index=False)
    rejects_df.to_csv(cleaned_dir / "rejected_rows.csv", index=False)
    dim_date.to_csv(cleaned_dir / "dim_date.csv", index=False)
    dim_customer.to_csv(cleaned_dir / "dim_customer.csv", index=False)
    dim_product.to_csv(cleaned_dir / "dim_product.csv", index=False)
    dim_geography.to_csv(cleaned_dir / "dim_geography.csv", index=False)
    fact_sales.to_csv(cleaned_dir / "fact_sales.csv", index=False)

    # Reconciliation assertions
    print("[4/6] Running reconciliation checks")
    clean_total_sales = round(float(clean_df["sales_amount"].sum()), 2)
    fact_total_sales = round(float(fact_sales["sales_amount"].sum()), 2)
    variance_sales = round(abs(clean_total_sales - fact_total_sales), 2)
    variance_pct = round((variance_sales / clean_total_sales * 100) if clean_total_sales else 0.0, 4)

    passed = (len(clean_df) == len(fact_sales)) and (variance_pct <= TOLERANCE_PCT)

    dq_summary = {
        "pipeline_run_at": datetime.now().isoformat(timespec="seconds"),
        "source_file": str(input_path),
        "raw_row_count": raw_row_count,
        "exact_duplicates_detected": raw_exact_dups,
        "exact_duplicates_removed": exact_dups_removed,
        "business_key_duplicates_removed": bk_dups_removed,
        "raw_null_counts": raw_nulls,
        "fixes_applied": {
            "region_casing_trimmed": region_casing_fixed,
            "region_imputed_from_state": regions_imputed,
            "product_name_imputed_from_id": products_imputed,
            "customer_id_imputed_unknown": customers_imputed,
            "dates_reformatted_to_iso": dates_reformatted,
            "discount_outliers_normalized": discount_outliers_fixed,
            "sales_recomputed_from_price_qty": sales_recomputed,
        },
        "quarantined_breakdown": rejects_df["reject_reason"].value_counts().to_dict(),
        "total_quarantined_rows": int(len(rejects_df)),
        "clean_row_count": int(len(clean_df)),
        "retention_rate_pct": round(len(clean_df) / raw_row_count * 100, 2) if raw_row_count else 0.0,
        "reconciliation": {
            "raw_sales_sum_all_numeric": round(raw_sales_sum_all, 2),
            "raw_sales_sum_positive_only": round(raw_sales_sum_positive, 2),
            "cleaned_csv_sales_total": clean_total_sales,
            "star_schema_fact_sales_total": fact_total_sales,
            "row_count_match": len(clean_df) == len(fact_sales),
            "sales_variance_abs": variance_sales,
            "sales_variance_pct": variance_pct,
            "tolerance_pct": TOLERANCE_PCT,
            "status": "PASS" if passed else "FAIL",
        },
    }

    with open(processed_dir / "data_quality_summary.json", "w", encoding="utf-8") as f:
        json.dump(dq_summary, f, indent=2)

    print(f"[5/6] Clean rows: {len(clean_df):,} | Quarantined: {len(rejects_df):,} | Duplicates removed: {exact_dups_removed + bk_dups_removed:,}")
    print(f"[6/6] Reconciliation: Clean=${clean_total_sales:,.2f} vs Fact=${fact_total_sales:,.2f} (var={variance_pct:.4f}%) -> {dq_summary['reconciliation']['status']}")

    if not passed:
        sys.exit(1)
    return dq_summary


def load_to_oracle(output_dir: Path) -> None:
    """
    Optional Oracle Database loader using python-oracledb.
    Reads credentials from ORACLE_USER, ORACLE_PASSWORD, ORACLE_DSN env vars.
    """
    import oracledb  # Lazy import so cleaning works without Oracle client

    user = os.environ["ORACLE_USER"]
    password = os.environ["ORACLE_PASSWORD"]
    dsn = os.environ["ORACLE_DSN"]

    cleaned_dir = output_dir / "cleaned"
    df = pd.read_csv(cleaned_dir / "retail_sales_cleaned.csv")

    with oracledb.connect(user=user, password=password, dsn=dsn) as conn:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE STG_RETAIL_SALES")
            rows = df[[
                "order_line_id", "order_id", "order_date", "ship_date", "ship_mode",
                "customer_id", "customer_name", "segment", "country", "region",
                "state", "city", "product_id", "category", "sub_category",
                "product_name", "unit_price", "quantity", "discount", "sales_amount", "profit"
            ]].values.tolist()
            cur.executemany(
                """
                INSERT INTO STG_RETAIL_SALES (
                    order_line_id, order_id, order_date, ship_date, ship_mode,
                    customer_id, customer_name, segment, country, region,
                    state, city, product_id, category, sub_category,
                    product_name, unit_price, quantity, discount, sales_amount, profit
                ) VALUES (
                    :1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11,
                    :12, :13, :14, :15, :16, :17, :18, :19, :20, :21
                )
                """,
                rows,
            )
        conn.commit()
    print(f"Loaded {len(rows):,} cleaned rows into Oracle STG_RETAIL_SALES.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Clean retail sales CSV and build star schema exports.")
    parser.add_argument(
        "--input",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "data" / "raw" / "retail_sales_raw.csv",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "data",
    )
    parser.add_argument(
        "--load-oracle",
        action="store_true",
        help="Also bulk-load cleaned rows into Oracle STG_RETAIL_SALES using ORACLE_* env vars.",
    )
    args = parser.parse_args()
    clean_sales_pipeline(args.input, args.output_dir)
    if args.load_oracle:
        load_to_oracle(args.output_dir)


if __name__ == "__main__":
    main()
