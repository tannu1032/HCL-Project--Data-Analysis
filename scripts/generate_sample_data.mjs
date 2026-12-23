/**
 * Reproducible Kaggle-style Retail Sales CSV generator.
 * Produces data/raw/retail_sales_raw.csv (~5,400 rows) across 2023-2025
 * intentionally seeded with realistic data-quality defects:
 *  - Null / blank fields (order_date, customer_id, region, product_name, sales_amount)
 *  - Exact duplicate rows & duplicate order_line_id keys
 *  - Negative sales_amount / negative quantity (returns & entry errors)
 *  - Mixed and invalid date formats (YYYY-MM-DD, DD/MM/YYYY, MM-DD-YYYY, DD-Mon-YYYY, invalid)
 *  - Region / category casing & trailing whitespace anomalies
 *  - Corrupt numeric strings and discount > 100% outliers
 */

import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const RAW_DIR = path.join(PROJECT_ROOT, 'data', 'raw');
fs.mkdirSync(RAW_DIR, { recursive: true });

// Deterministic Mulberry32 PRNG
function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = createRng(20261223);
const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const round2 = (n) => Math.round(n * 100) / 100;

const REGIONS = [
  { region: 'West', weight: 0.31, cities: [
    ['CA', 'Los Angeles'], ['CA', 'San Francisco'], ['CA', 'San Diego'],
    ['WA', 'Seattle'], ['OR', 'Portland'], ['CO', 'Denver'], ['AZ', 'Phoenix']
  ]},
  { region: 'East', weight: 0.27, cities: [
    ['NY', 'New York City'], ['PA', 'Philadelphia'], ['MA', 'Boston'],
    ['NJ', 'Newark'], ['VA', 'Richmond'], ['MD', 'Baltimore']
  ]},
  { region: 'Central', weight: 0.24, cities: [
    ['TX', 'Houston'], ['TX', 'Dallas'], ['IL', 'Chicago'],
    ['MI', 'Detroit'], ['MN', 'Minneapolis'], ['OH', 'Columbus']
  ]},
  { region: 'South', weight: 0.18, cities: [
    ['FL', 'Miami'], ['FL', 'Tampa'], ['GA', 'Atlanta'],
    ['NC', 'Charlotte'], ['TN', 'Nashville'], ['LA', 'New Orleans']
  ]}
];

function pickRegion() {
  const r = rng();
  let acc = 0;
  for (const item of REGIONS) {
    acc += item.weight;
    if (r <= acc) return item;
  }
  return REGIONS[0];
}

const SEGMENTS = ['Consumer', 'Consumer', 'Consumer', 'Corporate', 'Corporate', 'Home Office'];
const SHIP_MODES = ['Standard Class', 'Standard Class', 'Standard Class', 'Second Class', 'First Class', 'Same Day'];

const PRODUCTS = [
  // Technology
  { id: 'TEC-PH-1001', cat: 'Technology', sub: 'Phones', name: 'Apex Pro 15 Smartphone', price: 899, margin: 0.28, w: 10 },
  { id: 'TEC-PH-1002', cat: 'Technology', sub: 'Phones', name: 'Nova Edge 5G Handset', price: 649, margin: 0.25, w: 8 },
  { id: 'TEC-PH-1003', cat: 'Technology', sub: 'Phones', name: 'ClearTalk Business VoIP Phone', price: 229, margin: 0.22, w: 6 },
  { id: 'TEC-MA-1004', cat: 'Technology', sub: 'Machines', name: 'Canon ImageClass Laser Printer', price: 1199, margin: 0.21, w: 7 },
  { id: 'TEC-MA-1005', cat: 'Technology', sub: 'Machines', name: 'Epson ColorPro Multifunction', price: 789, margin: 0.20, w: 5 },
  { id: 'TEC-CO-1006', cat: 'Technology', sub: 'Copiers', name: 'XeroMax High-Speed Copier', price: 2499, margin: 0.34, w: 5 },
  { id: 'TEC-CO-1007', cat: 'Technology', sub: 'Copiers', name: 'PrintJet Desktop Copier 400', price: 1399, margin: 0.31, w: 4 },
  { id: 'TEC-AC-1008', cat: 'Technology', sub: 'Accessories', name: 'LogiWave Wireless Keyboard Combo', price: 95, margin: 0.36, w: 9 },
  { id: 'TEC-AC-1009', cat: 'Technology', sub: 'Accessories', name: 'HyperDock USB-C Docking Station', price: 189, margin: 0.32, w: 8 },
  { id: 'TEC-AC-1010', cat: 'Technology', sub: 'Accessories', name: 'UltraView 27in 4K Monitor', price: 429, margin: 0.26, w: 9 },
  // Furniture
  { id: 'FUR-CH-2001', cat: 'Furniture', sub: 'Chairs', name: 'ErgoFlex Mesh Executive Chair', price: 549, margin: 0.24, w: 9 },
  { id: 'FUR-CH-2002', cat: 'Furniture', sub: 'Chairs', name: 'ComfortBack Task Chair', price: 289, margin: 0.19, w: 8 },
  { id: 'FUR-CH-2003', cat: 'Furniture', sub: 'Chairs', name: 'Nordic Lounge Visitor Chair', price: 379, margin: 0.16, w: 5 },
  { id: 'FUR-TA-2004', cat: 'Furniture', sub: 'Tables', name: 'StandingPro Electric Desk 60in', price: 699, margin: 0.12, w: 7 },
  { id: 'FUR-TA-2005', cat: 'Furniture', sub: 'Tables', name: 'OakLine Conference Table 8ft', price: 1249, margin: 0.08, w: 4 },
  { id: 'FUR-BO-2006', cat: 'Furniture', sub: 'Bookcases', name: 'Metro Steel 5-Tier Bookcase', price: 259, margin: 0.11, w: 6 },
  { id: 'FUR-BO-2007', cat: 'Furniture', sub: 'Bookcases', name: 'Walnut Classic Library Rack', price: 419, margin: 0.09, w: 4 },
  { id: 'FUR-FU-2008', cat: 'Furniture', sub: 'Furnishings', name: 'LumiGlow LED Desk Lamp', price: 68, margin: 0.33, w: 7 },
  { id: 'FUR-FU-2009', cat: 'Furniture', sub: 'Furnishings', name: 'Acoustic Wall Panel Kit (6pk)', price: 149, margin: 0.29, w: 5 },
  { id: 'FUR-FU-2010', cat: 'Furniture', sub: 'Furnishings', name: 'FloorGuard Clear Chair Mat', price: 54, margin: 0.27, w: 6 },
  // Office Supplies
  { id: 'OFF-BI-3001', cat: 'Office Supplies', sub: 'Binders', name: 'DurableView 3-Ring Binder Pack', price: 42, margin: 0.38, w: 10 },
  { id: 'OFF-BI-3002', cat: 'Office Supplies', sub: 'Binders', name: 'Fellowes Spiral Binding System', price: 329, margin: 0.34, w: 6 },
  { id: 'OFF-PA-3003', cat: 'Office Supplies', sub: 'Paper', name: 'EcoBright Copy Paper Case (10rm)', price: 56, margin: 0.42, w: 11 },
  { id: 'OFF-PA-3004', cat: 'Office Supplies', sub: 'Paper', name: 'Premium Glossy Brochure Paper', price: 34, margin: 0.39, w: 7 },
  { id: 'OFF-ST-3005', cat: 'Office Supplies', sub: 'Storage', name: 'VaultSafe Modular Filing Cabinet', price: 319, margin: 0.23, w: 6 },
  { id: 'OFF-ST-3006', cat: 'Office Supplies', sub: 'Storage', name: 'StackNeat Desktop Organizer Set', price: 48, margin: 0.35, w: 8 },
  { id: 'OFF-AP-3007', cat: 'Office Supplies', sub: 'Appliances', name: 'BrewMaster Office Coffee Maker', price: 249, margin: 0.29, w: 6 },
  { id: 'OFF-AP-3008', cat: 'Office Supplies', sub: 'Appliances', name: 'CrossCut Heavy-Duty Shredder', price: 215, margin: 0.27, w: 6 },
  { id: 'OFF-AR-3009', cat: 'Office Supplies', sub: 'Art', name: 'ProMarker Studio Set (48pc)', price: 62, margin: 0.36, w: 6 },
  { id: 'OFF-EN-3010', cat: 'Office Supplies', sub: 'Envelopes', name: 'SecureSeal Security Envelopes', price: 29, margin: 0.44, w: 8 },
  { id: 'OFF-LA-3011', cat: 'Office Supplies', sub: 'Labels', name: 'ThermalShip Shipping Labels Roll', price: 38, margin: 0.41, w: 8 },
  { id: 'OFF-FA-3012', cat: 'Office Supplies', sub: 'Fasteners', name: 'HeavyGrip Clip & Staple Bulk Box', price: 22, margin: 0.40, w: 7 }
];

const totalProdWeight = PRODUCTS.reduce((s, p) => s + p.w, 0);
function pickProduct() {
  let r = rng() * totalProdWeight;
  for (const p of PRODUCTS) {
    r -= p.w;
    if (r <= 0) return p;
  }
  return PRODUCTS[0];
}

// Customer pool (520 customers)
const FIRST = ['Aarav', 'Maya', 'Liam', 'Sophia', 'Noah', 'Priya', 'Ethan', 'Olivia', 'Lucas', 'Ananya', 'Mason', 'Elena', 'Rohan', 'Chloe', 'Daniel', 'Zara', 'Arjun', 'Hannah', 'David', 'Kavya', 'James', 'Grace', 'Vikram', 'Amelia'];
const LAST = ['Patel', 'Sharma', 'Johnson', 'Williams', 'Brown', 'Garcia', 'Miller', 'Davis', 'Verma', 'Martinez', 'Anderson', 'Taylor', 'Thomas', 'Nair', 'Moore', 'Jackson', 'Martin', 'Lee', 'Reddy', 'Thompson', 'White', 'Harris', 'Gupta', 'Clark'];

const CUSTOMERS = [];
for (let i = 1; i <= 520; i++) {
  CUSTOMERS.push({
    id: `CUST-${String(i).padStart(4, '0')}`,
    name: `${pick(FIRST)} ${pick(LAST)}`,
    segment: pick(SEGMENTS)
  });
}

// Seasonality weights by month (Q4 holiday peak, minor March & Sep spikes)
const MONTH_WEIGHTS = [0.72, 0.68, 0.96, 0.85, 0.90, 0.94, 0.88, 0.95, 1.16, 1.04, 1.38, 1.52];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function randomDateInYear(year) {
  const sumW = MONTH_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = rng() * sumW;
  let month = 0;
  for (let m = 0; m < 12; m++) {
    r -= MONTH_WEIGHTS[m];
    if (r <= 0) { month = m; break; }
  }
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = randInt(1, daysInMonth);
  return { year, month: month + 1, day };
}

function addDays(d, offset) {
  const dt = new Date(Date.UTC(d.year, d.month - 1, d.day + offset));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

const pad2 = (n) => String(n).padStart(2, '0');
const fmtISO = (d) => `${d.year}-${pad2(d.month)}-${pad2(d.day)}`;
const fmtDMY = (d) => `${pad2(d.day)}/${pad2(d.month)}/${d.year}`;
const fmtMDY = (d) => `${pad2(d.month)}-${pad2(d.day)}-${d.year}`;
const fmtDMonY = (d) => `${pad2(d.day)}-${MONTH_NAMES[d.month - 1]}-${d.year}`;

const HEADERS = [
  'order_line_id', 'order_id', 'order_date', 'ship_date', 'ship_mode',
  'customer_id', 'customer_name', 'segment', 'country', 'region',
  'state', 'city', 'product_id', 'category', 'sub_category',
  'product_name', 'unit_price', 'quantity', 'discount', 'sales_amount', 'profit'
];

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const rows = [];
const cleanOrderYears = [
  { year: 2023, count: 1450 },
  { year: 2024, count: 1680 },
  { year: 2025, count: 1870 }
];

let orderSeq = 10001;
let lineSeq = 1;
const injectedStats = {
  base_rows: 5000,
  null_customer_id: 0,
  null_region: 0,
  null_product_name: 0,
  null_order_date: 0,
  null_sales_amount: 0,
  negative_sales: 0,
  negative_quantity: 0,
  invalid_date_strings: 0,
  mixed_date_formats: 0,
  whitespace_casing_region: 0,
  discount_outlier: 0,
  corrupt_numeric_sales: 0,
  exact_duplicates: 0,
  business_key_duplicates: 0
};

for (const grp of cleanOrderYears) {
  for (let i = 0; i < grp.count; i++) {
    const lineId = `LN-${String(lineSeq++).padStart(6, '0')}`;
    const ordId = `ORD-${grp.year}-${String(orderSeq).padStart(5, '0')}`;
    if (rng() > 0.35) orderSeq++;

    const od = randomDateInYear(grp.year);
    const shipDelay = randInt(1, 7);
    const sd = addDays(od, shipDelay);
    const shipMode = pick(SHIP_MODES);
    const cust = pick(CUSTOMERS);
    const regObj = pickRegion();
    const [state, city] = pick(regObj.cities);
    const prod = pickProduct();

    // Growth factor over years so YoY trends are clearly realistic
    const yearFactor = grp.year === 2023 ? 0.96 : grp.year === 2024 ? 1.00 : 1.06;
    const qty = rng() < 0.72 ? randInt(1, 4) : randInt(5, 9);
    const discountChoices = [0, 0, 0, 0, 0.05, 0.10, 0.15, 0.20, 0.30, 0.40];
    let discount = pick(discountChoices);
    // Slight regional discount variation (Central has heavier discounting -> realistic insight!)
    if (regObj.region === 'Central' && rng() < 0.30) discount = pick([0.20, 0.30, 0.40, 0.50]);
    if (regObj.region === 'South' && rng() < 0.18) discount = pick([0.15, 0.20, 0.30]);

    const unitPrice = round2(prod.price * yearFactor * (0.97 + rng() * 0.06));
    const gross = unitPrice * qty;
    let salesAmount = round2(gross * (1 - discount));
    const unitCost = unitPrice * (1 - prod.margin);
    let profit = round2(salesAmount - unitCost * qty);

    let orderDateStr = fmtISO(od);
    let shipDateStr = fmtISO(sd);
    let regionStr = regObj.region;
    let customerIdStr = cust.id;
    let productNameStr = prod.name;
    let qtyVal = qty;
    let discountVal = discount;
    let salesVal = salesAmount;
    let profitVal = profit;

    // --- Seed realistic data quality defects (~11% of rows affected) ---
    const defectRoll = rng();
    if (defectRoll < 0.025) {
      // Mixed valid date format (recoverable by parser)
      const fmt = pick([fmtDMY, fmtMDY, fmtDMonY]);
      orderDateStr = fmt(od);
      shipDateStr = fmt(sd);
      injectedStats.mixed_date_formats++;
    } else if (defectRoll < 0.032) {
      // Impossible / corrupt date string (unrecoverable -> quarantine)
      orderDateStr = pick(['2024-02-30', 'not_a_date', '32/13/2025', '00/00/2023']);
      injectedStats.invalid_date_strings++;
    } else if (defectRoll < 0.038) {
      // Blank order date (unrecoverable -> quarantine)
      orderDateStr = '';
      injectedStats.null_order_date++;
    } else if (defectRoll < 0.050) {
      // Negative sales amount (return/credit note -> quarantine)
      salesVal = round2(-Math.abs(salesAmount));
      profitVal = round2(-Math.abs(profit));
      injectedStats.negative_sales++;
    } else if (defectRoll < 0.056) {
      // Negative quantity (data entry error -> quarantine)
      qtyVal = -Math.abs(qty);
      salesVal = round2(-Math.abs(salesAmount));
      profitVal = round2(-Math.abs(profit));
      injectedStats.negative_quantity++;
    } else if (defectRoll < 0.070) {
      // Missing region (recoverable via state lookup!)
      regionStr = '';
      injectedStats.null_region++;
    } else if (defectRoll < 0.088) {
      // Whitespace / inconsistent casing in region (recoverable)
      regionStr = pick([
        ` ${regObj.region.toLowerCase()} `,
        regObj.region.toUpperCase(),
        `${regObj.region}  `,
        `  ${regObj.region.toLowerCase()}`
      ]);
      injectedStats.whitespace_casing_region++;
    } else if (defectRoll < 0.098) {
      // Missing customer_id (impute as 'CUST-UNKNOWN')
      customerIdStr = '';
      injectedStats.null_customer_id++;
    } else if (defectRoll < 0.105) {
      // Missing product_name (recoverable via product_id lookup!)
      productNameStr = '';
      injectedStats.null_product_name++;
    } else if (defectRoll < 0.111) {
      // Blank sales amount (recoverable from unit_price * qty * (1 - discount))
      salesVal = '';
      injectedStats.null_sales_amount++;
    } else if (defectRoll < 0.116) {
      // Corrupt numeric sales string (quarantine or recompute; we keep recoverable via recompute? Let's make unit_price clean so recompute works for half and invalid for N/A)
      salesVal = 'N/A';
      injectedStats.corrupt_numeric_sales++;
    } else if (defectRoll < 0.121) {
      // Discount outlier (> 1.0, e.g. entered as 20 instead of 0.20)
      discountVal = pick([1.5, 2.0, 15.0, 20.0]);
      injectedStats.discount_outlier++;
    }

    rows.push({
      order_line_id: lineId,
      order_id: ordId,
      order_date: orderDateStr,
      ship_date: shipDateStr,
      ship_mode: shipMode,
      customer_id: customerIdStr,
      customer_name: customerIdStr === '' ? '' : cust.name,
      segment: cust.segment,
      country: 'United States',
      region: regionStr,
      state,
      city,
      product_id: prod.id,
      category: prod.cat,
      sub_category: prod.sub,
      product_name: productNameStr,
      unit_price: unitPrice,
      quantity: qtyVal,
      discount: discountVal,
      sales_amount: salesVal,
      profit: profitVal
    });
  }
}

// Inject 120 exact duplicate rows
const dupCount = 120;
for (let i = 0; i < dupCount; i++) {
  const idx = randInt(0, rows.length - 1);
  rows.push({ ...rows[idx] });
  injectedStats.exact_duplicates++;
}

// Inject 45 business-key duplicate order_line_id rows (same line_id, slight whitespace/sales tweak)
const bkDupCount = 45;
for (let i = 0; i < bkDupCount; i++) {
  const idx = randInt(0, 4999);
  const src = rows[idx];
  if (typeof src.sales_amount === 'number' && src.sales_amount > 0 && src.order_date.includes('-')) {
    rows.push({ ...src, ship_mode: src.ship_mode + ' ' });
    injectedStats.business_key_duplicates++;
  }
}

// Deterministic shuffle so duplicates aren't all clustered at EOF
for (let i = rows.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1));
  const tmp = rows[i];
  rows[i] = rows[j];
  rows[j] = tmp;
}

const outPath = path.join(RAW_DIR, 'retail_sales_raw.csv');
const lines = [HEADERS.join(',')];
for (const r of rows) {
  lines.push(HEADERS.map((h) => csvEscape(r[h])).join(','));
}
fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');

console.log(`Generated ${rows.length} raw rows -> ${outPath}`);
console.log('Seeded defect summary:', JSON.stringify(injectedStats, null, 2));
