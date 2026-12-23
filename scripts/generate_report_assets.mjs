/**
 * Renders 5 crisp, print-ready PNG images for the Word Project Report using
 * Google Chrome headless against exact verified project data (analytics_snapshot.json
 * and data_quality_summary.json) plus the live dashboard/index.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const PROJECT = 'C:\\Users\\Tannu\\sales-performance-dashboard';
const OUT_DIR = path.join(PROJECT, 'docs', 'report_assets');
const TMP_DIR = path.join(OUT_DIR, '_tmp_html');
fs.mkdirSync(TMP_DIR, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const snap = JSON.parse(fs.readFileSync(path.join(PROJECT, 'data', 'processed', 'analytics_snapshot.json'), 'utf8'));
const dq = JSON.parse(fs.readFileSync(path.join(PROJECT, 'data', 'processed', 'data_quality_summary.json'), 'utf8'));

function captureHtml(htmlStr, pngName, width, height) {
  const htmlPath = path.join(TMP_DIR, pngName.replace('.png', '.html'));
  const pngPath = path.join(OUT_DIR, pngName);
  fs.writeFileSync(htmlPath, htmlStr, 'utf8');
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${width},${height}`,
    `--screenshot=${pngPath}`,
    'file:///' + htmlPath.replace(/\\/g, '/')
  ], { stdio: 'ignore' });
  console.log(`Captured ${pngName} (${Math.round(fs.statSync(pngPath).size / 1024)} KB)`);
}

function captureFile(filePath, pngName, width, height) {
  const pngPath = path.join(OUT_DIR, pngName);
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${width},${height}`,
    `--screenshot=${pngPath}`,
    'file:///' + filePath.replace(/\\/g, '/')
  ], { stdio: 'ignore' });
  console.log(`Captured ${pngName} (${Math.round(fs.statSync(pngPath).size / 1024)} KB)`);
}

// 1. Live dashboard screenshot (Executive Overview)
captureFile(path.join(PROJECT, 'dashboard', 'index.html'), 'dashboard_overview.png', 1360, 880);

// 2. Clean white Star Schema PNG (rendered directly from docs/star_schema.svg)
const starSvg = fs.readFileSync(path.join(PROJECT, 'docs', 'star_schema.svg'), 'utf8');
captureHtml(`<!doctype html><html><body style="margin:0;background:#ffffff;display:flex;align-items:center;justify-content:center;width:1040px;height:600px;">
<div style="width:1000px;">${starSvg}</div></body></html>`, 'star_schema.png', 1040, 600);

// 3. ETL & Reconciliation Architecture Flowchart PNG
captureHtml(`<!doctype html><html><head><style>
*{box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}
body{margin:0;background:#fff;width:1080px;height:420px;padding:24px 28px;}
h2{margin:0 0 4px;font-size:19px;color:#0f172a;text-align:center;}
.sub{margin:0 0 22px;font-size:12px;color:#64748b;text-align:center;}
.row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:16px;}
.box{flex:1;border-radius:10px;padding:14px 12px;border:1.8px solid #cbd5e1;background:#f8fafc;text-align:center;min-height:146px;display:flex;flex-direction:column;justify-content:center;}
.box .tag{font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px;display:inline-block;padding:2px 7px;border-radius:99px;}
.box h3{margin:2px 0 6px;font-size:13px;color:#0f172a;}
.box p{margin:0;font-size:10.5px;color:#475569;line-height:1.4;}
.b1{border-color:#64748b;background:#f8fafc;} .b1 .tag{background:#e2e8f0;color:#334155;}
.b2{border-color:#2563eb;background:#eff6ff;} .b2 .tag{background:#dbeafe;color:#1d4ed8;}
.b3{border-color:#4f46e5;background:#eef2ff;} .b3 .tag{background:#e0e7ff;color:#4338ca;}
.b4{border-color:#0d9488;background:#f0fdfa;} .b4 .tag{background:#ccfbf1;color:#0f766e;}
.b5{border-color:#d97706;background:#fffbeb;} .b5 .tag{background:#fef3c7;color:#b45309;}
.arr{font-size:22px;font-weight:800;color:#94a3b8;flex:0 0 18px;text-align:center;}
.audit{margin-top:24px;display:flex;justify-content:center;gap:28px;}
.pill{border-radius:8px;padding:8px 16px;font-size:11px;font-weight:600;border:1.4px solid;}
.p-red{background:#fef2f2;border-color:#fca5a5;color:#991b1b;}
.p-green{background:#ecfdf5;border-color:#6ee7b7;color:#065f46;}
.p-blue{background:#eff6ff;border-color:#93c5fd;color:#1e40af;}
.line-note{text-align:center;font-size:10.5px;color:#64748b;margin-top:16px;}
</style></head><body>
<h2>End-to-End Sales Analytics &amp; Reconciliation Architecture</h2>
<p class="sub">Layered data pipeline from raw Kaggle-schema CSV to reconciled star-schema warehouse and interactive BI dashboard</p>
<div class="row">
  <div class="box b1"><span class="tag">Layer 1 · Source</span><h3>Raw Retail CSV</h3><p>5,164 order lines<br/>2023–2025<br/>Nulls, duplicates,<br/>negatives &amp; mixed dates</p></div>
  <div class="arr">→</div>
  <div class="box b2"><span class="tag">Layer 2 · ETL</span><h3>Python / pandas Cleaning</h3><p>Dedup (164 rm)<br/>Date &amp; region fix<br/>Sales recompute (44)<br/>Quarantine (146)</p></div>
  <div class="arr">→</div>
  <div class="box b3"><span class="tag">Layer 3 · Staging</span><h3>Cleaned Star CSVs</h3><p>4,854 fact rows<br/>4 dimension CSVs<br/>94.00% retention<br/>$6,100,264.24 sales</p></div>
  <div class="arr">→</div>
  <div class="box b4"><span class="tag">Layer 4 · Warehouse</span><h3>Oracle SQL Star DW</h3><p>MERGE + ROW_NUMBER<br/>FACT_SALES + 4 DIMs<br/>6 Reporting Views<br/>Window Functions</p></div>
  <div class="arr">→</div>
  <div class="box b5"><span class="tag">Layer 5 · BI</span><h3>Power BI &amp; Web UI</h3><p>8 KPIs · 4 Slicers<br/>Time, Geo &amp; Product<br/>Drill-Downs<br/>Executive Insights</p></div>
</div>
<div class="audit">
  <div class="pill p-red">Quarantine Queue: 146 invalid rows → rejected_rows.csv &amp; AUD_ETL_REJECTS</div>
  <div class="pill p-green">✓ Reconciliation Gate: 0.0000% variance (PASS ≤ 0.10%)</div>
  <div class="pill p-blue">Parity Verified: Node.js 24 + node:sqlite DW</div>
</div>
<div class="line-note">Every pipeline run logs batch counts, rejects, and cross-layer total sales checks before publishing to reporting views.</div>
</body></html>`, 'architecture_flow.png', 1080, 420);

// 4. White Executive Output Summary Card (inspired by crisp printed report visual!)
const mt = snap.monthlyTrend;
const maxSales = Math.max(...mt.map(m => m.sales));
const trendW = 590, trendH = 175, pL = 44, pR = 14, pT = 14, pB = 28;
const tw = trendW - pL - pR, th = trendH - pT - pB;
const yT = (v) => pT + th - (v / (maxSales * 1.12)) * th;
const xT = (i) => pL + (i / (mt.length - 1)) * tw;
const salesPath = mt.map((m, i) => `${i === 0 ? 'M' : 'L'}${xT(i).toFixed(1)},${yT(m.sales).toFixed(1)}`).join(' ');
const areaPath = salesPath + ` L${xT(mt.length - 1).toFixed(1)},${(pT + th).toFixed(1)} L${pL},${(pT + th).toFixed(1)} Z`;
const maPath = mt.map((m, i) => `${i === 0 ? 'M' : 'L'}${xT(i).toFixed(1)},${yT(m.ma3_sales).toFixed(1)}`).join(' ');
let trendGrid = '';
for (let k = 0; k <= 3; k++) {
  const val = (maxSales * 1.12 * k) / 3;
  const yy = yT(val);
  trendGrid += `<line x1="${pL}" y1="${yy}" x2="${trendW - pR}" y2="${yy}" stroke="#e2e8f0" stroke-dasharray="3,3"/>`;
  trendGrid += `<text x="${pL - 6}" y="${yy + 3}" text-anchor="end" font-size="8.5" fill="#64748b">$${Math.round(val / 1000)}K</text>`;
}
let trendLabels = '';
mt.forEach((m, i) => {
  if (i % 5 === 0 || i === mt.length - 1) {
    trendLabels += `<text x="${xT(i)}" y="${trendH - 10}" text-anchor="middle" font-size="8" fill="#64748b">${m.year_month.slice(2)}</text>`;
  }
});

// Regional Donut SVG
const totalReg = snap.regionalPerf.reduce((s, r) => s + r.sales, 0);
const regColors = ['#2563eb', '#0d9488', '#d97706', '#6366f1'];
let startAngle = -Math.PI / 2;
let donutPaths = '';
snap.regionalPerf.forEach((r, idx) => {
  const angle = (r.sales / totalReg) * Math.PI * 2;
  const endAngle = startAngle + angle;
  const R = 64, ri = 38, cx = 80, cy = 80;
  const x1 = cx + R * Math.cos(startAngle), y1 = cy + R * Math.sin(startAngle);
  const x2 = cx + R * Math.cos(endAngle), y2 = cy + R * Math.sin(endAngle);
  const x3 = cx + ri * Math.cos(endAngle), y3 = cy + ri * Math.sin(endAngle);
  const x4 = cx + ri * Math.cos(startAngle), y4 = cy + ri * Math.sin(startAngle);
  const large = angle > Math.PI ? 1 : 0;
  donutPaths += `<path d="M${x1},${y1} A${R},${R} 0 ${large},1 ${x2},${y2} L${x3},${y3} A${ri},${ri} 0 ${large},0 ${x4},${y4} Z" fill="${regColors[idx]}" stroke="#fff" stroke-width="2"/>`;
  startAngle = endAngle;
});

// Top 6 products compact bars
const top6 = snap.top10Products.slice(0, 6);
const maxP = top6[0].sales;
const topBarsHtml = top6.map(p => {
  const col = p.margin_pct < 0 ? '#dc2626' : p.margin_pct < 10 ? '#d97706' : '#2563eb';
  return `<div style="margin-bottom:7px;">
    <div style="display:flex;justify-content:space-between;font-size:9.5px;margin-bottom:2px;">
      <span style="color:#1e293b;font-weight:600;">${p.sales_rank}. ${p.product_name}</span>
      <span style="color:#334155;font-weight:700;">$${(p.sales / 1000).toFixed(0)}K <span style="color:${col};font-weight:600;">(${p.margin_pct.toFixed(1)}%)</span></span>
    </div>
    <div style="height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden;"><div style="width:${(p.sales / maxP * 100).toFixed(1)}%;height:100%;background:${col};border-radius:99px;"></div></div>
  </div>`;
}).join('');

captureHtml(`<!doctype html><html><head><style>
*{box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}
body{margin:0;background:#fff;width:1040px;height:590px;padding:20px 24px;border:1px solid #e2e8f0;}
.hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:14px;}
.hdr h1{margin:0;font-size:19px;color:#0f172a;letter-spacing:.01em;}
.hdr .sub{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.06em;margin-top:2px;}
.hdr .right{text-align:right;font-size:11px;color:#334155;}
.hdr .right b{color:#059669;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:14px;}
.kpi{border:1px solid #e2e8f0;border-top:3px solid #2563eb;border-radius:7px;padding:10px 12px;background:#f8fafc;}
.kpi.t{border-top-color:#0d9488;}.kpi.i{border-top-color:#4f46e5;}.kpi.a{border-top-color:#d97706;}
.kpi .lbl{font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;}
.kpi .val{font-size:20px;font-weight:800;color:#0f172a;margin:3px 0 2px;}
.kpi .note{font-size:9.2px;color:#64748b;}
.mid{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;margin-bottom:14px;}
.panel{border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;background:#fff;}
.pt{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#1e293b;margin:0 0 6px;}
.leg-row{display:flex;align-items:center;justify-content:space-between;font-size:10px;margin-bottom:6px;color:#334155;}
.sw{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;}
.bot-note{font-size:9px;color:#64748b;display:flex;justify-content:space-between;border-top:1px solid #e2e8f0;padding-top:7px;}
</style></head><body>
  <div class="hdr">
    <div>
      <h1>SALES PERFORMANCE DASHBOARD</h1>
      <div class="sub">Executive Analytics · Retail Star-Schema Warehouse · Reconciled Output</div>
    </div>
    <div class="right">
      <div>Reporting Period: <strong>Jan 2023 – Dec 2025</strong></div>
      <div>Reconciliation: <b>PASS · 0.0000% variance (≤ 0.1%)</b></div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Total Sales</div><div class="val">$6,100,264</div><div class="note">4,854 clean order lines (+23.1% YoY '25)</div></div>
    <div class="kpi t"><div class="lbl">Total Profit</div><div class="val">$766,704</div><div class="note">Net profit after discounts &amp; cost</div></div>
    <div class="kpi i"><div class="lbl">Profit Margin</div><div class="val">12.57%</div><div class="note">Avg discount: 14.08% across orders</div></div>
    <div class="kpi a"><div class="lbl">Orders / AOV</div><div class="val">3,216</div><div class="note">AOV: $1,896.85 · 521 customers</div></div>
  </div>
  <div class="mid">
    <div class="panel">
      <div class="pt" style="display:flex;justify-content:space-between;">
        <span>Monthly Sales Trend &amp; 3-Month Rolling Avg</span>
        <span style="font-weight:500;font-size:9px;color:#64748b;"><i class="sw" style="background:#2563eb;"></i>Monthly &nbsp; <i class="sw" style="background:#0d9488;"></i>3M Avg</span>
      </div>
      <svg viewBox="0 0 ${trendW} ${trendH}" width="100%">
        ${trendGrid}
        <path d="${areaPath}" fill="rgba(37,99,235,0.10)"/>
        <path d="${salesPath}" fill="none" stroke="#2563eb" stroke-width="2.1"/>
        <path d="${maPath}" fill="none" stroke="#0d9488" stroke-width="1.8" stroke-dasharray="4,3"/>
        ${trendLabels}
      </svg>
    </div>
    <div class="panel">
      <div class="pt">Revenue Share by Region</div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
        <svg viewBox="0 0 160 160" width="146" height="146">
          ${donutPaths}
          <text x="80" y="76" text-anchor="middle" font-size="8.5" fill="#64748b" font-weight="700">TOTAL SALES</text>
          <text x="80" y="92" text-anchor="middle" font-size="13" fill="#0f172a" font-weight="800">$6.10M</text>
        </svg>
        <div style="flex:1;">
          ${snap.regionalPerf.map((r, i) => `<div class="leg-row"><span><i class="sw" style="background:${regColors[i]};"></i><b>${r.region}</b></span><span>${r.sales_share_pct.toFixed(1)}% · $${(r.sales / 1e6).toFixed(2)}M</span></div>`).join('')}
        </div>
      </div>
    </div>
  </div>
  <div class="panel" style="margin-bottom:10px;">
    <div class="pt">Top 6 Products by Revenue (Color Indicates Profit Margin Health)</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 22px;">
      ${topBarsHtml}
    </div>
  </div>
  <div class="bot-note">
    <span>Source: retail_sales_cleaned.csv · FACT_SALES (4,854 rows) · Author: Tannut (CSE, Roll No. 2500320101229)</span>
    <span>Peak Month: Dec 2025 ($292,819.64)</span>
  </div>
</body></html>`, 'dashboard_summary_panel.png', 1040, 590);

// 5. Discount Erosion & Regional Margin Comparison PNG
const discBands = snap.discountBands;
const maxAbsProfit = 650000;
const dBarHtml = discBands.map(b => {
  const isNeg = b.profit < 0;
  const pctW = Math.min(100, Math.abs(b.profit) / maxAbsProfit * 100);
  const col = isNeg ? '#dc2626' : b.margin_pct < 10 ? '#d97706' : '#059669';
  return `<div style="margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
      <span><b>${b.discount_band}</b> <span style="color:#64748b;">(${b.line_items.toLocaleString()} lines)</span></span>
      <span style="color:${col};font-weight:700;">${isNeg ? '-' : '+'}$${Math.abs(b.profit / 1000).toFixed(1)}K &nbsp;(${b.margin_pct.toFixed(2)}% margin)</span>
    </div>
    <div style="height:18px;background:#f1f5f9;border-radius:6px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="width:${pctW.toFixed(1)}%;height:100%;background:${col};border-radius:5px;"></div>
    </div>
  </div>`;
}).join('');

const regBarHtml = snap.regionalPerf.map(r => {
  const col = r.margin_pct < 10 ? '#dc2626' : '#2563eb';
  return `<div style="margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
      <span><b>${r.region}</b> <span style="color:#64748b;">(Avg Disc: ${r.avg_discount_pct.toFixed(2)}%)</span></span>
      <span style="color:${col};font-weight:700;">${r.margin_pct.toFixed(2)}% margin &nbsp;·&nbsp; $${(r.profit / 1000).toFixed(1)}K</span>
    </div>
    <div style="height:18px;background:#f1f5f9;border-radius:6px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="width:${(r.margin_pct / 18 * 100).toFixed(1)}%;height:100%;background:${col};border-radius:5px;"></div>
    </div>
  </div>`;
}).join('');

captureHtml(`<!doctype html><html><head><style>
*{box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}
body{margin:0;background:#fff;width:1040px;height:360px;padding:20px 26px;border:1px solid #e2e8f0;}
h2{margin:0 0 4px;font-size:16px;color:#0f172a;text-align:center;}
.sub{text-align:center;font-size:11px;color:#64748b;margin:0 0 18px;}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;}
.card{border:1px solid #e2e8f0;border-radius:9px;padding:14px 16px;background:#ffffff;}
.card h3{margin:0 0 12px;font-size:12.5px;color:#1e293b;text-transform:uppercase;letter-spacing:.04em;}
.callout{margin-top:10px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:7px 10px;font-size:10px;color:#991b1b;}
.callout.b{background:#eff6ff;border-color:#bfdbfe;color:#1e40af;}
</style></head><body>
<h2>Profitability Deep Dive: Discount Erosion vs. Regional Margin</h2>
<p class="sub">Demonstrating why capping heavy discounting (26%+) and reviewing Central region pricing are the highest-leverage actions</p>
<div class="grid">
  <div class="card">
    <h3>Net Profit by Discount Band</h3>
    ${dBarHtml}
    <div class="callout"><b>Key Risk:</b> 26%+ discounts represent 24.5% of lines but erase <b>$192,970.97</b> in profit.</div>
  </div>
  <div class="card">
    <h3>Profit Margin by Region vs. Avg Discount</h3>
    ${regBarHtml}
    <div class="callout b"><b>Insight:</b> Central averages <b>19.17% discount</b> (~7 pts above West/East), slashing margin to <b>5.42%</b>.</div>
  </div>
</div>
</body></html>`, 'discount_and_region_analysis.png', 1040, 360);

// Cleanup temp HTML
fs.rmSync(TMP_DIR, { recursive: true, force: true });
console.log('All report assets generated cleanly ->', OUT_DIR);
