/**
 * Parity ETL, Star-Schema SQLite Load & Reconciliation Runner (Node.js 24)
 *
 * Implements the exact same cleaning, normalization, quarantine, star-schema
 * modeling, and analytical SQL queries as python/clean_sales_data.py and
 * sql/oracle/*.sql — executed locally against Node's built-in SQLite engine
 * (node:sqlite) so every number, KPI, Top-10 list, monthly trend, and
 * 0.1% reconciliation check is ACTUALLY computed and verified end-to-end.
 */

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const RAW_PATH = path.join(PROJECT_ROOT, 'data', 'raw', 'retail_sales_raw.csv');
const CLEANED_DIR = path.join(PROJECT_ROOT, 'data', 'cleaned');
const PROCESSED_DIR = path.join(PROJECT_ROOT, 'data', 'processed');
fs.mkdirSync(CLEANED_DIR, { recursive: true });
fs.mkdirSync(PROCESSED_DIR, { recursive: true });

const TOLERANCE_PCT = 0.1;

const STATE_TO_REGION = {
  CA: 'West', WA: 'West', OR: 'West', CO: 'West', AZ: 'West', NV: 'West', UT: 'West',
  NY: 'East', PA: 'East', MA: 'East', NJ: 'East', VA: 'East', MD: 'East',
  TX: 'Central', IL: 'Central', MI: 'Central', MN: 'Central', OH: 'Central',
  FL: 'South', GA: 'South', NC: 'South', TN: 'South', LA: 'South'
};

const MONTH_MAP = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
};
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad2 = (n) => String(n).padStart(2, '0');
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;

function titleCase(s) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => csvEscape(r[h])).join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
}

function isValidYMD(y, m, d) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
}

function parseMixedDate(val) {
  const s = (val ?? '').trim();
  if (!s) return [null, 'missing'];

  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    return isValidYMD(y, mo, d) ? [`${y}-${pad2(mo)}-${pad2(d)}`, 'iso'] : [null, 'invalid'];
  }
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) {
    let [d, mo, y] = [+m[1], +m[2], +m[3]];
    if (mo > 12 && d >= 1 && d <= 12) [d, mo] = [mo, d];
    return isValidYMD(y, mo, d) ? [`${y}-${pad2(mo)}-${pad2(d)}`, 'reformatted'] : [null, 'invalid'];
  }
  m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (m) {
    let [mo, d, y] = [+m[1], +m[2], +m[3]];
    if (mo > 12 && d >= 1 && d <= 12) [d, mo] = [mo, d];
    return isValidYMD(y, mo, d) ? [`${y}-${pad2(mo)}-${pad2(d)}`, 'reformatted'] : [null, 'invalid'];
  }
  m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(s);
  if (m) {
    const d = +m[1];
    const mo = MONTH_MAP[m[2].toLowerCase()];
    const y = +m[3];
    if (mo && isValidYMD(y, mo, d)) return [`${y}-${pad2(mo)}-${pad2(d)}`, 'reformatted'];
    return [null, 'invalid'];
  }
  return [null, 'invalid'];
}

function toNum(v) {
  const s = String(v ?? '').trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

// --- 1. Read Raw CSV ---
const text = fs.readFileSync(RAW_PATH, 'utf8').trim();
const allLines = text.split(/\r?\n/);
const headers = parseCsvLine(allLines[0]);
const rawRecords = allLines.slice(1).map((line) => {
  const vals = parseCsvLine(line);
  const obj = {};
  headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
  return obj;
});

const rawRowCount = rawRecords.length;
const rawNullCounts = {};
for (const h of headers) {
  rawNullCounts[h] = rawRecords.filter((r) => r[h].trim() === '').length;
}

let rawSalesSumAll = 0;
let rawSalesSumPositive = 0;
let rawNegativeSalesCount = 0;
let rawNegativeQtyCount = 0;
let rawNonNumericSales = 0;
for (const r of rawRecords) {
  const s = toNum(r.sales_amount);
  const q = toNum(r.quantity);
  if (Number.isNaN(s)) rawNonNumericSales++;
  else {
    rawSalesSumAll += s;
    if (s > 0) rawSalesSumPositive += s;
    if (s < 0) rawNegativeSalesCount++;
  }
  if (!Number.isNaN(q) && q < 0) rawNegativeQtyCount++;
}

// --- 2. Trim & Deduplicate ---
const trimmed = rawRecords.map((r) => {
  const o = {};
  for (const h of headers) o[h] = (r[h] ?? '').trim();
  return o;
});

const seenExact = new Set();
const afterExact = [];
let exactDupsRemoved = 0;
for (const r of trimmed) {
  const sig = headers.map((h) => r[h]).join('\x1f');
  if (seenExact.has(sig)) exactDupsRemoved++;
  else { seenExact.add(sig); afterExact.push(r); }
}

const seenKey = new Set();
const deduped = [];
let bkDupsRemoved = 0;
for (const r of afterExact) {
  if (seenKey.has(r.order_line_id)) bkDupsRemoved++;
  else { seenKey.add(r.order_line_id); deduped.push(r); }
}

// Product lookup for imputation
const prodLookup = new Map();
for (const r of deduped) {
  if (r.product_name && !prodLookup.has(r.product_id)) {
    prodLookup.set(r.product_id, r.product_name);
  }
}

// --- 3. Clean, Impute, Parse Dates, Quarantine ---
let regionCasingFixed = 0;
let regionsImputed = 0;
let productsImputed = 0;
let customersImputed = 0;
let datesReformatted = 0;
let datesMissing = 0;
let datesInvalid = 0;
let discountOutliersFixed = 0;
let salesRecomputed = 0;

const cleanRows = [];
const rejectedRows = [];
const quarantinedBreakdown = {};

for (const r of deduped) {
  if (r.region && r.region !== titleCase(r.region)) regionCasingFixed++;
  let region = r.region ? titleCase(r.region) : '';
  const category = titleCase(r.category);
  const segment = titleCase(r.segment);
  const shipMode = titleCase(r.ship_mode);

  if (!region) {
    region = STATE_TO_REGION[r.state.toUpperCase()] ?? 'Unknown';
    regionsImputed++;
  }

  let productName = r.product_name;
  if (!productName) {
    productName = prodLookup.get(r.product_id) ?? 'Unknown Product';
    productsImputed++;
  }

  let customerId = r.customer_id;
  let customerName = r.customer_name;
  if (!customerId) {
    customerId = 'CUST-UNKNOWN';
    if (!customerName) customerName = 'Guest / Unknown Customer';
    customersImputed++;
  }

  const [odIso, odStatus] = parseMixedDate(r.order_date);
  const [sdIso] = parseMixedDate(r.ship_date);
  if (odStatus === 'reformatted') datesReformatted++;
  else if (odStatus === 'missing') datesMissing++;
  else if (odStatus === 'invalid') datesInvalid++;

  const unitPrice = toNum(r.unit_price);
  const qty = toNum(r.quantity);
  let discount = toNum(r.discount);
  if (Number.isNaN(discount)) discount = 0;
  let sales = toNum(r.sales_amount);
  const profitRaw = toNum(r.profit);

  if (discount > 1.0) {
    discountOutliersFixed++;
    if (discount >= 10.0 && discount <= 100.0) discount = discount / 100.0;
    else discount = 0.0;
  }
  discount = Math.max(0, Math.min(0.90, discount));

  if (Number.isNaN(sales) && !Number.isNaN(unitPrice) && qty > 0) {
    sales = round2(unitPrice * qty * (1 - discount));
    salesRecomputed++;
  }

  let rejectReason = '';
  if (odStatus === 'missing') rejectReason = 'MISSING_ORDER_DATE';
  else if (odStatus === 'invalid') rejectReason = 'INVALID_ORDER_DATE';
  else if (Number.isNaN(qty) || qty <= 0) rejectReason = 'NEGATIVE_OR_INVALID_QTY';
  else if (Number.isNaN(sales)) rejectReason = 'UNRECOVERABLE_SALES';
  else if (sales <= 0) rejectReason = 'NEGATIVE_OR_ZERO_SALES';

  if (rejectReason) {
    quarantinedBreakdown[rejectReason] = (quarantinedBreakdown[rejectReason] ?? 0) + 1;
    rejectedRows.push({ ...r, reject_reason: rejectReason });
    continue;
  }

  const shipDateFinal = sdIso ?? odIso;
  const odDt = new Date(odIso + 'T00:00:00Z');
  const sdDt = new Date(shipDateFinal + 'T00:00:00Z');
  const shipDays = Math.max(0, Math.round((sdDt - odDt) / 86400000));
  const yr = odDt.getUTCFullYear();
  const mo = odDt.getUTCMonth() + 1;
  const qtr = `Q${Math.ceil(mo / 3)}`;
  const ym = `${yr}-${pad2(mo)}`;
  const dateKey = Number(`${yr}${pad2(mo)}${pad2(odDt.getUTCDate())}`);
  const salesFinal = round2(sales);
  const profitFinal = round2(Number.isNaN(profitRaw) ? 0 : profitRaw);
  const marginPct = salesFinal > 0 ? round2((profitFinal / salesFinal) * 100) : 0;

  cleanRows.push({
    order_line_id: r.order_line_id,
    order_id: r.order_id,
    order_date: odIso,
    ship_date: shipDateFinal,
    ship_mode: shipMode,
    ship_days: shipDays,
    customer_id: customerId,
    customer_name: customerName,
    segment,
    country: r.country,
    region,
    state: r.state,
    city: r.city,
    product_id: r.product_id,
    category,
    sub_category: r.sub_category,
    product_name: productName,
    unit_price: round2(unitPrice),
    quantity: Math.round(qty),
    discount: round4(discount),
    sales_amount: salesFinal,
    profit: profitFinal,
    order_year: yr,
    order_quarter: qtr,
    order_month: mo,
    year_month: ym,
    date_key: dateKey,
    profit_margin_pct: marginPct
  });
}

// --- 4. Build Star Schema Dimensions & Fact ---
const dimDateMap = new Map();
const dimCustMap = new Map();
const dimProdMap = new Map();
const dimGeoMap = new Map();

for (const r of cleanRows) {
  if (!dimDateMap.has(r.date_key)) {
    const dt = new Date(r.order_date + 'T00:00:00Z');
    const dow = dt.getUTCDay();
    dimDateMap.set(r.date_key, {
      date_key: r.date_key,
      full_date: r.order_date,
      cal_year: r.order_year,
      cal_quarter: r.order_quarter,
      cal_month: r.order_month,
      year_month: r.year_month,
      month_name: MONTH_NAMES[r.order_month - 1],
      day_of_week: DAY_NAMES[dow],
      is_weekend: (dow === 0 || dow === 6) ? 'Y' : 'N'
    });
  }
  if (!dimCustMap.has(r.customer_id)) {
    dimCustMap.set(r.customer_id, {
      customer_id: r.customer_id,
      customer_name: r.customer_name,
      segment: r.segment
    });
  }
  if (!dimProdMap.has(r.product_id)) {
    dimProdMap.set(r.product_id, {
      product_id: r.product_id,
      product_name: r.product_name,
      category: r.category,
      sub_category: r.sub_category
    });
  }
  const gKey = `${r.country}|${r.region}|${r.state}|${r.city}`;
  if (!dimGeoMap.has(gKey)) {
    dimGeoMap.set(gKey, { country: r.country, region: r.region, state: r.state, city: r.city });
  }
}

const dimDate = [...dimDateMap.values()].sort((a, b) => a.date_key - b.date_key);
const dimCustomer = [...dimCustMap.values()]
  .sort((a, b) => a.customer_id.localeCompare(b.customer_id))
  .map((c, i) => ({ customer_key: i + 1, ...c }));
const dimProduct = [...dimProdMap.values()]
  .sort((a, b) => a.product_id.localeCompare(b.product_id))
  .map((p, i) => ({ product_key: i + 1, ...p }));
const dimGeography = [...dimGeoMap.values()]
  .sort((a, b) => a.region.localeCompare(b.region) || a.state.localeCompare(b.state) || a.city.localeCompare(b.city))
  .map((g, i) => ({ geo_key: i + 1, ...g }));

const custKeyById = new Map(dimCustomer.map((c) => [c.customer_id, c.customer_key]));
const prodKeyById = new Map(dimProduct.map((p) => [p.product_id, p.product_key]));
const geoKeyBySig = new Map(dimGeography.map((g) => [`${g.country}|${g.region}|${g.state}|${g.city}`, g.geo_key]));

const factSales = cleanRows.map((r) => ({
  order_line_id: r.order_line_id,
  order_id: r.order_id,
  date_key: r.date_key,
  customer_key: custKeyById.get(r.customer_id),
  product_key: prodKeyById.get(r.product_id),
  geo_key: geoKeyBySig.get(`${r.country}|${r.region}|${r.state}|${r.city}`),
  ship_date: r.ship_date,
  ship_mode: r.ship_mode,
  ship_days: r.ship_days,
  unit_price: r.unit_price,
  quantity: r.quantity,
  discount: r.discount,
  sales_amount: r.sales_amount,
  profit: r.profit
}));

// --- 5. Write Cleaned & Star-Schema CSVs ---
writeCsv(path.join(CLEANED_DIR, 'retail_sales_cleaned.csv'), [
  'order_line_id', 'order_id', 'order_date', 'ship_date', 'ship_mode', 'ship_days',
  'customer_id', 'customer_name', 'segment', 'country', 'region', 'state', 'city',
  'product_id', 'category', 'sub_category', 'product_name',
  'unit_price', 'quantity', 'discount', 'sales_amount', 'profit',
  'order_year', 'order_quarter', 'order_month', 'year_month', 'profit_margin_pct'
], cleanRows);
writeCsv(path.join(CLEANED_DIR, 'rejected_rows.csv'), [...headers, 'reject_reason'], rejectedRows);
writeCsv(path.join(CLEANED_DIR, 'dim_date.csv'), ['date_key', 'full_date', 'cal_year', 'cal_quarter', 'cal_month', 'year_month', 'month_name', 'day_of_week', 'is_weekend'], dimDate);
writeCsv(path.join(CLEANED_DIR, 'dim_customer.csv'), ['customer_key', 'customer_id', 'customer_name', 'segment'], dimCustomer);
writeCsv(path.join(CLEANED_DIR, 'dim_product.csv'), ['product_key', 'product_id', 'product_name', 'category', 'sub_category'], dimProduct);
writeCsv(path.join(CLEANED_DIR, 'dim_geography.csv'), ['geo_key', 'country', 'region', 'state', 'city'], dimGeography);
writeCsv(path.join(CLEANED_DIR, 'fact_sales.csv'), ['order_line_id', 'order_id', 'date_key', 'customer_key', 'product_key', 'geo_key', 'ship_date', 'ship_mode', 'ship_days', 'unit_price', 'quantity', 'discount', 'sales_amount', 'profit'], factSales);

// --- 6. Load into SQLite Star Schema (Mirrors Oracle DDL & Views) ---
const dbPath = path.join(PROCESSED_DIR, 'retail_sales_dw.sqlite');
if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE dim_date (
    date_key INTEGER PRIMARY KEY,
    full_date TEXT NOT NULL,
    cal_year INTEGER NOT NULL,
    cal_quarter TEXT NOT NULL,
    cal_month INTEGER NOT NULL,
    year_month TEXT NOT NULL,
    month_name TEXT NOT NULL,
    day_of_week TEXT NOT NULL,
    is_weekend TEXT NOT NULL CHECK (is_weekend IN ('Y','N'))
  );
  CREATE TABLE dim_customer (
    customer_key INTEGER PRIMARY KEY,
    customer_id TEXT NOT NULL UNIQUE,
    customer_name TEXT NOT NULL,
    segment TEXT NOT NULL
  );
  CREATE TABLE dim_product (
    product_key INTEGER PRIMARY KEY,
    product_id TEXT NOT NULL UNIQUE,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    sub_category TEXT NOT NULL
  );
  CREATE TABLE dim_geography (
    geo_key INTEGER PRIMARY KEY,
    country TEXT NOT NULL,
    region TEXT NOT NULL,
    state TEXT NOT NULL,
    city TEXT NOT NULL
  );
  CREATE TABLE fact_sales (
    order_line_id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    date_key INTEGER NOT NULL REFERENCES dim_date(date_key),
    customer_key INTEGER NOT NULL REFERENCES dim_customer(customer_key),
    product_key INTEGER NOT NULL REFERENCES dim_product(product_key),
    geo_key INTEGER NOT NULL REFERENCES dim_geography(geo_key),
    ship_date TEXT NOT NULL,
    ship_mode TEXT NOT NULL,
    ship_days INTEGER NOT NULL CHECK (ship_days >= 0),
    unit_price REAL NOT NULL CHECK (unit_price >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    discount REAL NOT NULL CHECK (discount >= 0 AND discount <= 0.90),
    sales_amount REAL NOT NULL CHECK (sales_amount > 0),
    profit REAL NOT NULL
  );
`);

const insDate = db.prepare('INSERT INTO dim_date VALUES (?,?,?,?,?,?,?,?,?)');
for (const d of dimDate) insDate.run(d.date_key, d.full_date, d.cal_year, d.cal_quarter, d.cal_month, d.year_month, d.month_name, d.day_of_week, d.is_weekend);

const insCust = db.prepare('INSERT INTO dim_customer VALUES (?,?,?,?)');
for (const c of dimCustomer) insCust.run(c.customer_key, c.customer_id, c.customer_name, c.segment);

const insProd = db.prepare('INSERT INTO dim_product VALUES (?,?,?,?,?)');
for (const p of dimProduct) insProd.run(p.product_key, p.product_id, p.product_name, p.category, p.sub_category);

const insGeo = db.prepare('INSERT INTO dim_geography VALUES (?,?,?,?,?)');
for (const g of dimGeography) insGeo.run(g.geo_key, g.country, g.region, g.state, g.city);

const insFact = db.prepare('INSERT INTO fact_sales VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
db.exec('BEGIN');
for (const f of factSales) {
  insFact.run(f.order_line_id, f.order_id, f.date_key, f.customer_key, f.product_key, f.geo_key,
    f.ship_date, f.ship_mode, f.ship_days, f.unit_price, f.quantity, f.discount, f.sales_amount, f.profit);
}
db.exec('COMMIT');

// Analytical Views / Queries (window functions + JOINs + GROUP BY)
const kpiRow = db.prepare(`
  SELECT
    COUNT(*) AS fact_rows,
    COUNT(DISTINCT order_id) AS total_orders,
    COUNT(DISTINCT customer_key) AS active_customers,
    SUM(quantity) AS total_quantity,
    ROUND(SUM(sales_amount), 2) AS total_sales,
    ROUND(SUM(profit), 2) AS total_profit,
    ROUND(SUM(profit) * 100.0 / SUM(sales_amount), 2) AS profit_margin_pct,
    ROUND(SUM(sales_amount) / COUNT(DISTINCT order_id), 2) AS avg_order_value,
    ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct
  FROM fact_sales
`).get();

const yearlySummary = db.prepare(`
  WITH yr AS (
    SELECT d.cal_year,
           ROUND(SUM(f.sales_amount), 2) AS sales,
           ROUND(SUM(f.profit), 2) AS profit,
           COUNT(DISTINCT f.order_id) AS orders
    FROM fact_sales f
    JOIN dim_date d ON f.date_key = d.date_key
    GROUP BY d.cal_year
  )
  SELECT cal_year, sales, profit, orders,
         ROUND(profit * 100.0 / sales, 2) AS margin_pct,
         ROUND((sales - LAG(sales) OVER (ORDER BY cal_year)) * 100.0
               / NULLIF(LAG(sales) OVER (ORDER BY cal_year), 0), 2) AS yoy_growth_pct
  FROM yr
  ORDER BY cal_year
`).all();

const monthlyTrend = db.prepare(`
  WITH m AS (
    SELECT d.year_month, d.cal_year, d.cal_quarter, d.cal_month,
           ROUND(SUM(f.sales_amount), 2) AS sales,
           ROUND(SUM(f.profit), 2) AS profit,
           COUNT(DISTINCT f.order_id) AS orders,
           SUM(f.quantity) AS quantity
    FROM fact_sales f
    JOIN dim_date d ON f.date_key = d.date_key
    GROUP BY d.year_month, d.cal_year, d.cal_quarter, d.cal_month
  )
  SELECT year_month, cal_year, cal_quarter, cal_month, sales, profit, orders, quantity,
         ROUND(AVG(sales) OVER (ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS ma3_sales,
         ROUND(SUM(sales) OVER (ORDER BY year_month), 2) AS cumulative_sales,
         ROUND((sales - LAG(sales) OVER (ORDER BY year_month)) * 100.0
               / NULLIF(LAG(sales) OVER (ORDER BY year_month), 0), 2) AS mom_growth_pct
  FROM m
  ORDER BY year_month
`).all();

const regionalPerf = db.prepare(`
  SELECT g.region,
         ROUND(SUM(f.sales_amount), 2) AS sales,
         ROUND(SUM(f.profit), 2) AS profit,
         COUNT(DISTINCT f.order_id) AS orders,
         SUM(f.quantity) AS quantity,
         ROUND(AVG(f.discount) * 100.0, 2) AS avg_discount_pct,
         ROUND(SUM(f.profit) * 100.0 / SUM(f.sales_amount), 2) AS margin_pct,
         ROUND(SUM(f.sales_amount) * 100.0 / SUM(SUM(f.sales_amount)) OVER (), 2) AS sales_share_pct,
         RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS sales_rank
  FROM fact_sales f
  JOIN dim_geography g ON f.geo_key = g.geo_key
  GROUP BY g.region
  ORDER BY sales DESC
`).all();

const categoryPerf = db.prepare(`
  SELECT p.category, p.sub_category,
         ROUND(SUM(f.sales_amount), 2) AS sales,
         ROUND(SUM(f.profit), 2) AS profit,
         SUM(f.quantity) AS quantity,
         ROUND(AVG(f.discount) * 100.0, 2) AS avg_discount_pct,
         ROUND(SUM(f.profit) * 100.0 / SUM(f.sales_amount), 2) AS margin_pct
  FROM fact_sales f
  JOIN dim_product p ON f.product_key = p.product_key
  GROUP BY p.category, p.sub_category
  ORDER BY p.category, sales DESC
`).all();

const top10Products = db.prepare(`
  SELECT p.product_id, p.product_name, p.category, p.sub_category,
         ROUND(SUM(f.sales_amount), 2) AS sales,
         ROUND(SUM(f.profit), 2) AS profit,
         SUM(f.quantity) AS quantity,
         ROUND(SUM(f.profit) * 100.0 / SUM(f.sales_amount), 2) AS margin_pct,
         DENSE_RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS sales_rank
  FROM fact_sales f
  JOIN dim_product p ON f.product_key = p.product_key
  GROUP BY p.product_id, p.product_name, p.category, p.sub_category
  ORDER BY sales DESC
  LIMIT 10
`).all();

const top3ByRegion = db.prepare(`
  WITH ranked AS (
    SELECT g.region, p.product_name, p.category,
           ROUND(SUM(f.sales_amount), 2) AS sales,
           ROW_NUMBER() OVER (PARTITION BY g.region ORDER BY SUM(f.sales_amount) DESC) AS rn
    FROM fact_sales f
    JOIN dim_geography g ON f.geo_key = g.geo_key
    JOIN dim_product p ON f.product_key = p.product_key
    GROUP BY g.region, p.product_name, p.category
  )
  SELECT region, rn, product_name, category, sales
  FROM ranked
  WHERE rn <= 3
  ORDER BY region, rn
`).all();

const segmentPerf = db.prepare(`
  SELECT c.segment,
         ROUND(SUM(f.sales_amount), 2) AS sales,
         ROUND(SUM(f.profit), 2) AS profit,
         COUNT(DISTINCT f.order_id) AS orders,
         COUNT(DISTINCT c.customer_key) AS customers,
         ROUND(SUM(f.profit) * 100.0 / SUM(f.sales_amount), 2) AS margin_pct
  FROM fact_sales f
  JOIN dim_customer c ON f.customer_key = c.customer_key
  GROUP BY c.segment
  ORDER BY sales DESC
`).all();

const discountBands = db.prepare(`
  SELECT
    CASE
      WHEN discount = 0 THEN '0% (No Discount)'
      WHEN discount <= 0.15 THEN '1% - 15%'
      WHEN discount <= 0.25 THEN '16% - 25%'
      ELSE '26%+ (Heavy)'
    END AS discount_band,
    COUNT(*) AS line_items,
    ROUND(SUM(sales_amount), 2) AS sales,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(SUM(profit) * 100.0 / SUM(sales_amount), 2) AS margin_pct
  FROM fact_sales
  GROUP BY discount_band
  ORDER BY MIN(discount)
`).all();

const topStates = db.prepare(`
  SELECT g.region, g.state,
         ROUND(SUM(f.sales_amount), 2) AS sales,
         ROUND(SUM(f.profit), 2) AS profit,
         COUNT(DISTINCT f.order_id) AS orders
  FROM fact_sales f
  JOIN dim_geography g ON f.geo_key = g.geo_key
  GROUP BY g.region, g.state
  ORDER BY sales DESC
  LIMIT 10
`).all();

// --- 7. Reconciliation Verification ---
const cleanTotalSales = round2(cleanRows.reduce((s, r) => s + r.sales_amount, 0));
const sqlTotalSales = round2(kpiRow.total_sales);
const varianceAbs = round2(Math.abs(cleanTotalSales - sqlTotalSales));
const variancePct = cleanTotalSales ? round4((varianceAbs / cleanTotalSales) * 100) : 0;
const rowCountMatch = (cleanRows.length === kpiRow.fact_rows);
const withinTolerance = variancePct <= TOLERANCE_PCT;

const dqSummary = {
  pipeline_run_at: new Date().toISOString().slice(0, 19),
  source_file: 'data/raw/retail_sales_raw.csv',
  verification_engine: 'Node.js 24 + node:sqlite (1:1 parity with Python pandas & Oracle SQL scripts)',
  raw_row_count: rawRowCount,
  raw_non_numeric_sales: rawNonNumericSales,
  raw_negative_sales_count: rawNegativeSalesCount,
  raw_negative_qty_count: rawNegativeQtyCount,
  exact_duplicates_removed: exactDupsRemoved,
  business_key_duplicates_removed: bkDupsRemoved,
  raw_null_counts: rawNullCounts,
  fixes_applied: {
    region_casing_trimmed: regionCasingFixed,
    region_imputed_from_state: regionsImputed,
    product_name_imputed_from_id: productsImputed,
    customer_id_imputed_unknown: customersImputed,
    dates_reformatted_to_iso: datesReformatted,
    discount_outliers_normalized: discountOutliersFixed,
    sales_recomputed_from_price_qty: salesRecomputed
  },
  quarantined_breakdown: quarantinedBreakdown,
  total_quarantined_rows: rejectedRows.length,
  clean_row_count: cleanRows.length,
  retention_rate_pct: round2((cleanRows.length / rawRowCount) * 100),
  star_schema_counts: {
    dim_date: dimDate.length,
    dim_customer: dimCustomer.length,
    dim_product: dimProduct.length,
    dim_geography: dimGeography.length,
    fact_sales: factSales.length
  },
  reconciliation: {
    raw_sales_sum_all_numeric: round2(rawSalesSumAll),
    raw_sales_sum_positive_only: round2(rawSalesSumPositive),
    cleaned_csv_row_count: cleanRows.length,
    cleaned_csv_sales_total: cleanTotalSales,
    sql_dw_row_count: kpiRow.fact_rows,
    sql_dw_sales_total: sqlTotalSales,
    row_count_match: rowCountMatch,
    sales_variance_abs: varianceAbs,
    sales_variance_pct: variancePct,
    tolerance_pct: TOLERANCE_PCT,
    status: (rowCountMatch && withinTolerance) ? 'PASS' : 'FAIL'
  }
};

const analyticsSnapshot = {
  kpis: kpiRow,
  yearlySummary,
  monthlyTrend,
  regionalPerf,
  categoryPerf,
  top10Products,
  top3ByRegion,
  segmentPerf,
  discountBands,
  topStates
};

fs.writeFileSync(path.join(PROCESSED_DIR, 'data_quality_summary.json'), JSON.stringify(dqSummary, null, 2), 'utf8');
fs.writeFileSync(path.join(PROCESSED_DIR, 'analytics_snapshot.json'), JSON.stringify(analyticsSnapshot, null, 2), 'utf8');

// Also write compact dashboard data payload (aggregated grain for fast offline HTML filtering)
const cubeMap = new Map();
for (const r of cleanRows) {
  // Compact record for interactive slicers (Region, Year, Category, Segment) + Month/Sub-Category/Product/State drill-down
  const key = `${r.year_month}|${r.order_quarter}|${r.region}|${r.state}|${r.category}|${r.sub_category}|${r.segment}|${r.product_name}`;
  let acc = cubeMap.get(key);
  if (!acc) {
    acc = [r.year_month, r.order_year, r.order_quarter, r.region, r.state, r.category, r.sub_category, r.segment, r.product_name, 0, 0, 0, 0];
    cubeMap.set(key, acc);
  }
  acc[9] = round2(acc[9] + r.sales_amount);
  acc[10] = round2(acc[10] + r.profit);
  acc[11] += r.quantity;
  acc[12] += 1; // line count
}
// Order counts per slice are approximated via distinct order map for overall & tracked cleanly at row level
// Wait: let's store distinct order counts directly using compact rows? Actually 4,700 rows as compact arrays is tiny (~300 KB)!
// Even better: 4,700 rows gives 100% exact distinct Order IDs & Customers across ANY slicer combination!
const compactRows = cleanRows.map((r) => [
  r.order_id,          // 0
  r.year_month,        // 1
  r.order_year,        // 2
  r.order_quarter,     // 3
  r.region,            // 4
  r.state,             // 5
  r.category,          // 6
  r.sub_category,      // 7
  r.segment,           // 8
  r.product_name,      // 9
  r.sales_amount,      // 10
  r.profit,            // 11
  r.quantity,          // 12
  r.discount,          // 13
  r.customer_id        // 14
]);

const dashboardPayload = {
  columns: ['order_id', 'ym', 'year', 'quarter', 'region', 'state', 'category', 'sub_category', 'segment', 'product_name', 'sales', 'profit', 'qty', 'discount', 'customer_id'],
  rows: compactRows,
  dq: dqSummary,
  analytics: analyticsSnapshot
};
fs.writeFileSync(path.join(PROCESSED_DIR, 'dashboard_data.json'), JSON.stringify(dashboardPayload), 'utf8');

db.close();

console.log('=== ETL & STAR-SCHEMA VERIFICATION COMPLETE ===');
console.log(`Raw rows:         ${rawRowCount}`);
console.log(`Exact dups rm:    ${exactDupsRemoved}`);
console.log(`BK dups rm:       ${bkDupsRemoved}`);
console.log(`Quarantined:      ${rejectedRows.length} -> ${JSON.stringify(quarantinedBreakdown)}`);
console.log(`Clean rows:       ${cleanRows.length} (${dqSummary.retention_rate_pct}% retention)`);
console.log(`Star Schema:      ${JSON.stringify(dqSummary.star_schema_counts)}`);
console.log(`Total Sales CSV:  $${cleanTotalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`Total Sales SQL:  $${sqlTotalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
console.log(`Variance:         $${varianceAbs} (${variancePct}%) | Threshold: ${TOLERANCE_PCT}% | Status: ${dqSummary.reconciliation.status}`);
console.log(`KPIs:             ${JSON.stringify(kpiRow)}`);
console.log(`Top 3 Products:   ${top10Products.slice(0, 3).map(p => `${p.product_name} ($${p.sales})`).join(', ')}`);
if (dqSummary.reconciliation.status !== 'PASS') process.exit(1);
