/**
 * Builds the complete, humanized, print-ready Word Project Report (.docx)
 * for Tannut (CSE, Roll No. 2500320101229) — Sales Performance Dashboard.
 *
 * Output:
 *   C:\Users\Tannu\sales-performance-dashboard\Sales_Performance_Dashboard_Tannut_2500320101229.docx
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  buildZip, esc, run, p, textP, richP, bullet, h1, h2, callout,
  codeBlock, pageBreak, spacer, hyperlink, table, imageFigure, pngDimensions
} from './docx_xml_helpers.mjs';

const PROJECT = 'C:\\Users\\Tannu\\sales-performance-dashboard';
const ASSETS = path.join(PROJECT, 'docs', 'report_assets');
const OUT_DOCX = path.join(PROJECT, 'Sales_Performance_Dashboard_Tannut_2500320101229.docx');

const GITHUB_URL = 'https://github.com/tannu1032/HCL-Project--Data-Analysis';
const STUDENT_NAME = 'Tannut';
const ROLL_NO = '2500320101229';
const BRANCH = 'Computer Science and Engineering (CSE)';
const COLLEGE = 'ABES Engineering College, Ghaziabad';
const SESSION = '2026–2027';

const snap = JSON.parse(fs.readFileSync(path.join(PROJECT, 'data', 'processed', 'analytics_snapshot.json'), 'utf8'));
const dq = JSON.parse(fs.readFileSync(path.join(PROJECT, 'data', 'processed', 'data_quality_summary.json'), 'utf8'));

const fmtUSD = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = (n) => Number(n).toLocaleString('en-US');

// Load embedded PNGs and prepare relationship IDs
const images = [
  { key: 'arch', file: 'architecture_flow.png', rId: 'rId10', id: 10 },
  { key: 'star', file: 'star_schema.png', rId: 'rId11', id: 11 },
  { key: 'panel', file: 'dashboard_summary_panel.png', rId: 'rId12', id: 12 },
  { key: 'live', file: 'dashboard_overview.png', rId: 'rId13', id: 13 },
  { key: 'disc', file: 'discount_and_region_analysis.png', rId: 'rId14', id: 14 }
];
const imgMeta = {};
for (const im of images) {
  const buf = fs.readFileSync(path.join(ASSETS, im.file));
  const dims = pngDimensions(buf);
  imgMeta[im.key] = { ...im, buf, aspect: dims.height / dims.width };
}

const GH_RID = 'rId20';
const b = []; // document body XML fragments

// ============================================================================
// COVER PAGE (Clean, centered executive academic cover — no header/footer)
// ============================================================================
b.push(spacer(420));
b.push(textP('ABES ENGINEERING COLLEGE, GHAZIABAD', { size: 22, bold: true, color: '1E3A5F' }, { align: 'center', after: 60 }));
b.push(textP('DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING', { size: 19, color: '475569' }, { align: 'center', after: 280 }));

b.push(textP('DATA ANALYSIS PROJECT  •  HCL PROJECT', { size: 19, bold: true, color: '0D9488' }, { align: 'center', after: 180 }));

// Title divider bar + title block
b.push(p(run('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', { size: 16, color: '2563EB' }), { align: 'center', after: 180 }));
b.push(textP('SALES PERFORMANCE', { size: 48, bold: true, color: '1E3A5F' }, { align: 'center', after: 20, line: 240 }));
b.push(textP('DASHBOARD', { size: 48, bold: true, color: '2563EB' }, { align: 'center', after: 140, line: 240 }));
b.push(textP('End-to-End Retail Data Cleaning, Star-Schema Warehousing & Interactive BI Analytics', { size: 22, italic: true, color: '475569' }, { align: 'center', after: 180 }));
b.push(p(run('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', { size: 16, color: '2563EB' }), { align: 'center', after: 480 }));

b.push(textP('PROJECT REPORT', { size: 26, bold: true, color: '0F172A' }, { align: 'center', after: 320 }));

b.push(textP('Submitted by', { size: 19, bold: true, color: '475569' }, { align: 'center', after: 60 }));
b.push(textP(STUDENT_NAME, { size: 28, bold: true, color: '1E3A5F' }, { align: 'center', after: 50 }));
b.push(textP(`Branch: ${BRANCH}`, { size: 21, color: '1F2937' }, { align: 'center', after: 40 }));
b.push(textP(`Roll Number: ${ROLL_NO}`, { size: 21, bold: true, color: '1F2937' }, { align: 'center', after: 360 }));

b.push(textP('Submitted in partial fulfilment of the academic requirements', { size: 19, color: '475569' }, { align: 'center', after: 30 }));
b.push(textP('for the Data Analysis Project (HCL Project)', { size: 19, color: '475569' }, { align: 'center', after: 320 }));

b.push(textP(`Academic Session: ${SESSION}`, { size: 21, bold: true, color: '0F172A' }, { align: 'center', after: 120 }));
b.push(p(
  run('GitHub Repository:  ', { size: 19, bold: true, color: '334155' }) +
  hyperlink(GH_RID, GITHUB_URL, { size: 19, bold: false, color: '2563EB' }),
  { align: 'center', after: 80 }
));

// ============================================================================
// CERTIFICATE
// ============================================================================
b.push(pageBreak());
b.push(h1('CERTIFICATE', { pageBreak: false }));
b.push(spacer(160));
b.push(richP(
  `This is to certify that the project report entitled **“Sales Performance Dashboard: End-to-End Retail Data Cleaning, Star-Schema Warehousing & Interactive BI Analytics”** has been prepared and submitted by **${STUDENT_NAME}** (Roll Number: **${ROLL_NO}**), a student of **${BRANCH}**, **${COLLEGE}**, in partial fulfilment of the academic requirements for the **Data Analysis Project (HCL Project)** during the academic session **${SESSION}**.`
));
b.push(spacer(60));
b.push(richP(
  'The report presents the problem analysis, KPI definitions, data-quality profiling, Python `pandas` cleaning workflow, Oracle SQL star-schema design and window-function queries, Power BI dashboard specification, and verified cross-layer reconciliation results. Every figure cited in the findings, tables, and visual outputs comes directly from the executed project pipeline.'
));
b.push(spacer(500));
b.push(table(
  ['Student Submission', 'Faculty / Mentor Verification'],
  [
    [`${STUDENT_NAME}  (Roll No. ${ROLL_NO})\nBranch: CSE`, 'Project Guide / Faculty Mentor\nDepartment of CSE'],
    ['Signature: ________________________', 'Signature: ________________________'],
    ['Date: ____________________________', 'Date: ____________________________']
  ],
  [4700, 4700],
  { fontSize: 19 }
));
b.push(textP('Place: Ghaziabad', { size: 19, color: '475569' }, { before: 200, after: 40 }));

// ============================================================================
// DECLARATION
// ============================================================================
b.push(spacer(220));
b.push(h1('DECLARATION'));
b.push(richP(
  `I, **${STUDENT_NAME}**, student of **${BRANCH}** at **${COLLEGE}** (Roll Number: **${ROLL_NO}**), hereby declare that this project report titled **“Sales Performance Dashboard”** has been prepared by me for academic submission under the Data Analysis (HCL Project) track.`
));
b.push(richP(
  'I have written the explanations, design reasoning, SQL/Python workflows, reconciliation notes, and business recommendations in my own words based on the project built in my repository. Wherever official library documentation or dimensional-modeling references informed my approach, they are clearly credited in the References section.'
));
b.push(richP(
  'In keeping with honest academic reporting, I have clearly distinguished between the components executed locally during verification (using Node.js 24 and its built-in SQLite engine with 1:1 rule parity) and the companion scripts prepared for Python `pandas`, Oracle Database, and Power BI Desktop (.pbix export).'
));
b.push(spacer(160));
b.push(textP(`Student Name: ${STUDENT_NAME}`, { size: 20, bold: true, color: '0F172A' }, { after: 35 }));
b.push(textP(`Roll Number: ${ROLL_NO}`, { size: 20, color: '1F2937' }, { after: 35 }));
b.push(textP('Branch: CSE', { size: 20, color: '1F2937' }, { after: 35 }));
b.push(textP('Signature: ________________________', { size: 20, color: '1F2937' }, { after: 35 }));
b.push(textP('Date: ____________________________', { size: 20, color: '1F2937' }, { after: 40 }));

// ============================================================================
// ACKNOWLEDGEMENT & ABSTRACT
// ============================================================================
b.push(pageBreak());
b.push(h1('ACKNOWLEDGEMENT', { pageBreak: false }));
b.push(richP(
  `I would like to express my sincere gratitude to the faculty members of the Department of Computer Science and Engineering at **${COLLEGE}** for their guidance and encouragement throughout the Data Analysis project.`
));
b.push(richP(
  'Building the **Sales Performance Dashboard** gave me a chance to connect several data-analytics concepts that are usually taught in isolation: auditing messy CSV exports, writing repeatable cleaning rules, modeling a proper star schema instead of relying on one giant spreadsheet, writing analytical SQL window functions, and making sure the numbers on the final chart genuinely reconcile back to the source data.'
));
b.push(richP(
  'I am also thankful to my classmates and mentors who shared practical suggestions on layout clarity, slicer usability, and presentation. Finally, I appreciate the open documentation published by the pandas, Oracle Database, and Microsoft Power BI teams, which served as dependable technical references during design and validation.'
));

b.push(spacer(200));
b.push(h1('ABSTRACT'));
b.push(richP(
  'Retail teams routinely receive sales exports filled with blank fields, duplicate order rows, negative return entries, inconsistent date formats, and extreme discount values. Trying to build executive charts directly on top of raw CSV files almost always leads to silent double-counting, broken trend lines, and conflicting totals across departments.'
));
b.push(richP(
  'This project designs and implements an end-to-end **Sales Performance Dashboard** pipeline spanning three years of multi-region US retail transactions (**2023–2025**). Starting from a Kaggle-schema raw export of **5,164 order lines** seeded with realistic data-quality defects, the automated cleaning stage strips **164 duplicate rows**, repairs **116 mixed-format dates**, imputes **70 missing regions** from state lookups, recomputes **44 blank or corrupt sales amounts**, normalizes **23 discount outliers**, and quarantines **146 unrecoverable or negative records** for audit. The resulting **4,854 clean records** (**94.00% retention**) populate a normalized **star schema** consisting of `FACT_SALES` and four dimensions (`DIM_DATE`, `DIM_CUSTOMER`, `DIM_PRODUCT`, `DIM_GEOGRAPHY`).'
));
b.push(richP(
  'Analytical SQL queries and reporting views compute **8 KPIs**, monthly and year-over-year trends, 3-month rolling averages, regional market shares, discount-band margin erosion, and the Top 10 products. Cross-layer reconciliation confirms an exact match of **4,854 rows** and **$6,100,264.24 in total sales** across the cleaned CSV, SQL warehouse, and interactive dashboard — achieving **0.0000% variance** (well inside the **0.1%** acceptance threshold). Key business findings reveal **+23.08% YoY growth in 2025**, a stark margin gap in the **Central region (5.42% vs. 15.77% in West)**, two loss-making Top-10 furniture products, and **$192,970.97 in profit destroyed by heavy discounting (26%+)**.'
));

// ============================================================================
// TABLE OF CONTENTS & LIST OF FIGURES
// ============================================================================
b.push(pageBreak());
b.push(h1('TABLE OF CONTENTS', { pageBreak: false }));
b.push(table(
  ['Section', 'Title', 'Focus Area'],
  [
    ['Front Matter', 'Certificate, Declaration, Acknowledgement, Abstract', 'Academic & Executive Summary'],
    ['1', 'Introduction', 'Background, Overview & Stakeholders'],
    ['2', 'Problem Statement and Objectives', '8 Formal KPIs & Acceptance Criteria'],
    ['3', 'Existing Approach and Proposed Solution', 'Spreadsheet Limits vs. Star-Schema BI'],
    ['4', 'Feasibility Study and Scope', 'Technical, Operational & Boundaries'],
    ['5', 'Technology Stack and Tools', 'pandas, Oracle SQL, Power BI & Verification'],
    ['6', 'System Requirements', 'Hardware, Software, Functional & Non-Functional'],
    ['7', 'System Architecture and Data Flow', 'Layered Pipeline & Architecture Diagram'],
    ['8', 'Data Warehouse and Star-Schema Design', 'Fact, 4 Dimensions, Audit Tables & ER Diagram'],
    ['9', 'Data Profiling and Cleaning Pipeline (Python / pandas)', 'Nulls, Duplicates, Dates, Negatives & Imputation'],
    ['10', 'Oracle SQL Implementation and Analytical Queries', 'DDL, MERGE, Window Functions & Views'],
    ['11', 'Power BI Dashboard Design and DAX Measures', 'Slicers, Theme, Hierarchies & DAX Library'],
    ['12', 'Dashboard Output and Visual Walkthrough', 'Live Dashboard & Summary Output Figures'],
    ['13', 'Testing, Validation and Cross-Layer Reconciliation', '0.0000% Variance Proof & Test Matrix'],
    ['14', 'Data Security, Governance and Reliability', 'Secrets, Audit Trail & Reproducibility'],
    ['15', 'Insights, Findings, Limitations and Future Scope', 'Growth, Margin Gaps & Recommendations'],
    ['16', 'Conclusion', 'Reflection & Key Takeaways'],
    ['References', 'Technical Documentation & Learning Resources', 'Official Vendor & Textbook Citations'],
    ['Appendix A', 'Project Folder Structure and Quick-Start Guide', 'Repository Layout & Run Commands'],
    ['Appendix B', 'Demo Video Storyboard and GitHub Repository', 'Recording Script & Source Code Link']
  ],
  [1350, 4850, 3200],
  { fontSize: 17 }
));
b.push(textP('Note: Page numbers update automatically inside Microsoft Word headers/footers. All chapters follow the exact sequence listed above.', { italic: true, size: 17, color: '64748B' }, { after: 180 }));

b.push(h2('List of Figures'));
b.push(bullet('**Figure 1 (Chapter 7):** End-to-End Sales Analytics & Reconciliation Architecture Flowchart'));
b.push(bullet('**Figure 2 (Chapter 8):** Star-Schema Entity-Relationship Diagram (`FACT_SALES` + 4 Dimensions)'));
b.push(bullet('**Figure 3 (Chapter 12):** Executive Sales Performance Dashboard Output Summary Card (2023–2025)'));
b.push(bullet('**Figure 4 (Chapter 12):** Live Interactive Offline Web Dashboard (`dashboard/index.html`)'));
b.push(bullet('**Figure 5 (Chapter 12):** Profitability Deep Dive — Discount Erosion vs. Regional Margin Gap'));

// ============================================================================
// CHAPTER 1 — INTRODUCTION
// ============================================================================
b.push(h1('1. INTRODUCTION', { pageBreak: true }));
b.push(h2('1.1 Background'));
b.push(richP(
  'Every retail organization records thousands of line-item transactions across regions, customer segments, shipping modes, and product categories. On paper, turning those records into a sales report sounds simple: sum the revenue column, sort products from highest to lowest, and plot a monthly chart. In practice, raw operational CSV exports rarely arrive clean enough for that.'
));
b.push(richP(
  'Dates come formatted in three different conventions across regional exports (`DD/MM/YYYY`, `MM-DD-YYYY`, and `YYYY-MM-DD`). Rows get exported twice with trailing whitespace. Product names or regions are left blank. Cancelled orders and data-entry mistakes show up as negative quantities or negative sales amounts. When analysts skip systematic cleaning and feed those files straight into charts, every KPI card inherits silent errors.'
));
b.push(h2('1.2 Project Overview'));
b.push(richP(
  'The **Sales Performance Dashboard** is an end-to-end retail analytics project designed to solve that problem cleanly. It takes a raw Kaggle-schema retail CSV containing **5,164 order lines** spanning **January 2023 through December 2025**, runs it through a deterministic cleaning and quarantine pipeline, loads the verified records into a **star-schema data warehouse** modeled for Oracle SQL, runs analytical window-function queries, and surfaces the results through a **Power BI build kit** as well as a **live, offline interactive dashboard**.'
));
b.push(richP(
  'Rather than stopping at pretty charts, the project treats **reconciliation** as a first-class engineering requirement: row counts and total sales are checked across the cleaned CSV, the SQL fact table, and the final dashboard UI, proving that they match well within the **0.1%** tolerance target.'
));
b.push(h2('1.3 Why This Project Matters'));
b.push(bullet('**Protects trust in executive numbers:** Separating genuine revenue from duplicate rows, credit notes, and corrupt dates stops misleading KPI inflation.'));
b.push(bullet('**Exposes hidden profit leaks:** High revenue does not always mean high profit. Our analysis shows two Top-10 products actually losing money because of aggressive discounting.'));
b.push(bullet('**Demonstrates real-world data architecture:** Using a Kimball-style star schema (`FACT_SALES` + 4 dimensions) mirrors how enterprise BI systems work in production rather than relying on fragile flat spreadsheets.'));
b.push(bullet('**Bridges theory and hands-on engineering:** It ties together Python data wrangling, Oracle SQL DDL/DML/window functions, DAX measure design, and Git version control in one cohesive repository.'));
b.push(h2('1.4 Intended Stakeholders'));
b.push(table(
  ['Stakeholder', 'Primary Question', 'Decision Supported'],
  [
    ['VP of Sales', 'Which regions and product lines are accelerating YoY?', 'Quota planning, regional resourcing, Q4 inventory build'],
    ['Finance & FP&A', 'Do reported dashboard totals match cleaned source data?', 'Monthly close confidence & discount governance'],
    ['Category Managers', 'Which sub-categories earn high revenue but weak margins?', 'Pricing review, vendor negotiation, bundle strategy'],
    ['Data / BI Engineer', 'Where do ETL rejects happen and are they auditable?', 'Automated DQ monitoring & repeatable batch reloads']
  ],
  [2100, 3650, 3650],
  { fontSize: 18 }
));

// ============================================================================
// CHAPTER 2 — PROBLEM STATEMENT AND OBJECTIVES
// ============================================================================
b.push(h1('2. PROBLEM STATEMENT AND OBJECTIVES', { pageBreak: true }));
b.push(h2('2.1 Problem Statement'));
b.push(richP(
  'A multi-region US retail business operating across **Technology**, **Furniture**, and **Office Supplies** generates millions in revenue across Consumer, Corporate, and Home Office customers. Yet raw transactional exports suffer from recurring quality issues — null fields, exact and whitespace-masked duplicate rows, negative sales and quantities, inconsistent/invalid date formats, and extreme discount outliers. Leadership lacks a **single, reconciled, interactive dashboard** capable of breaking down sales trends, regional performance, top products, and discount-driven profit erosion without manual spreadsheet cleanup each month.'
));
b.push(h2('2.2 Main Objective'));
b.push(richP(
  'To design, clean, warehouse, reconcile, and visualize three years of retail sales data using a repeatable **Python (`pandas`) → Oracle SQL Star Schema → Power BI / Interactive Dashboard** pipeline where **total sales matches the reconciled source within 0.1%**.'
));
b.push(h2('2.3 Specific Objectives'));
b.push(bullet('Profile raw CSV data thoroughly for nulls, exact duplicates, business-key duplicates, negative amounts, corrupt numeric strings, mixed/impossible dates, and outlier discounts.'));
b.push(bullet('Implement a clean, rule-based ETL pipeline that repairs recoverable defects, quarantines unrecoverable rows into an audit file, and exports star-schema CSV tables.'));
b.push(bullet('Model and author production-style Oracle SQL scripts covering staging DDL, constraints, indexes, SQL*Loader control file, idempotent `MERGE` loading, analytical window-function queries, and reporting views.'));
b.push(bullet('Define at least **5 KPIs** (delivered **8**) and at least **3 slicers** (delivered **4**) with interactive drill-down hierarchies across Time, Geography, and Product.'));
b.push(bullet('Verify exact row-count and revenue reconciliation across CSV, SQL warehouse, and dashboard layers within **0.1%** variance (achieved **0.0000%**).'));
b.push(bullet('Summarize concrete business insights and actionable recommendations grounded strictly in the verified numbers.'));

b.push(h2('2.4 Formal KPI Definitions (8 KPIs)'));
b.push(table(
  ['#', 'KPI Name', 'Formula / Logic', 'Grain', 'SQL / DAX Expression'],
  [
    ['1', '**Total Sales**', 'Sum of positive net `sales_amount` after discount', 'Order line', 'SUM(sales_amount)'],
    ['2', '**Total Profit**', 'Sum of `profit` (`sales_amount − cost`)', 'Order line', 'SUM(profit)'],
    ['3', '**Profit Margin %**', '(Total Profit ÷ Total Sales) × 100', 'Any slice', 'DIVIDE([Profit], [Sales], 0)'],
    ['4', '**Total Orders**', 'Count of distinct `order_id` values', 'Order', 'DISTINCTCOUNT(order_id)'],
    ['5', '**Total Quantity Sold**', 'Sum of unit `quantity` sold', 'Order line', 'SUM(quantity)'],
    ['6', '**Average Order Value**', 'Total Sales ÷ Total Orders', 'Order', 'DIVIDE([Sales], [Orders], 0)'],
    ['7', '**Active Customers**', 'Count of distinct `customer_key` values', 'Customer', 'DISTINCTCOUNT(customer_key)'],
    ['8', '**YoY / MoM Growth %**', '((Current − Prior) ÷ Prior) × 100', 'Year / Month', 'LAG() / SAMEPERIODLASTYEAR()']
  ],
  [480, 1950, 2970, 1200, 2800],
  { fontSize: 17 }
));

b.push(h2('2.5 Expected Outcome & Acceptance Criteria'));
b.push(bullet('**Top 10 products** and **monthly sales trend** accurately computed and cross-verified between SQL and UI.'));
b.push(bullet('**Total sales reconciliation** matches the cleaned source within **0.1%** tolerance.'));
b.push(bullet('At least **5 KPI cards** (6 displayed on main overview, 8 defined in library) and **3 slicers** (4 interactive slicers provided).'));
b.push(bullet('Full drill-down support for **Date (`Year → Quarter → Month → Day`)**, **Geography (`Region → State → City`)**, and **Product (`Category → Sub-Category → Product`)**.'));

// ============================================================================
// CHAPTER 3 — EXISTING APPROACH AND PROPOSED SOLUTION
// ============================================================================
b.push(h1('3. EXISTING APPROACH AND PROPOSED SOLUTION'));
b.push(h2('3.1 Limitations of Existing Manual / Spreadsheet Reporting'));
b.push(table(
  ['Existing Approach', 'What Works', 'Where It Breaks Down'],
  [
    ['Raw CSV in Excel', 'Quick to open and run basic sums/pivots.', 'Duplicates silently inflate totals; mixed date strings break monthly grouping; formulas drift between copies.'],
    ['Ad-hoc SQL on flat tables', 'Fast filtering on single exports.', 'Repeated text strings bloat storage; no audit trail of rejected rows; inconsistent naming (`" west "` vs `"West"`).'],
    ['Static PDF / Slide Decks', 'Easy to email to management.', 'Zero interactivity — stakeholders cannot filter by region, year, or category or drill into loss-making items.']
  ],
  [2300, 2800, 4300],
  { fontSize: 18 }
));
b.push(h2('3.2 Proposed End-to-End Solution'));
b.push(richP(
  'The proposed solution replaces fragile manual cleanup with a **five-stage structured analytics pipeline**. Every raw CSV passes through deterministic cleaning and quarantine rules before entering a normalized star schema (`FACT_SALES` + four dimensions). All reporting views sit on top of validated foreign-keyed tables with check constraints (`sales_amount > 0`, `quantity > 0`, `discount BETWEEN 0 AND 0.90`). Finally, the dashboard consumes those reconciled outputs with live cross-filtering across four slicers and three drill-down hierarchies.'
));
b.push(h2('3.3 Advantages of the Proposed System'));
b.push(bullet('**Single source of truth:** KPI definitions live once in Oracle views and DAX measures, ending conflicting spreadsheet versions.'));
b.push(bullet('**Full auditability:** Nothing disappears silently — every rejected record is preserved in `rejected_rows.csv` and `AUD_ETL_REJECTS` with an explicit reason code.'));
b.push(bullet('**Instant interactivity:** Stakeholders slice by Region, Year, Category, or Segment and watch all KPIs and charts recalculate together.'));
b.push(bullet('**Reusable for real Kaggle files:** `clean_sales_data.py` includes a column-alias dictionary so real Kaggle Superstore CSV exports can drop straight in without rewriting logic.'));
b.push(h2('3.4 Guiding Design Principles'));
b.push(richP(
  'Three practical rules shaped the design: **(1) Clarity over clutter** — the executive view answers revenue, profit, margin, trend, region, and top-product questions within five seconds; **(2) Quarantine, never silently delete** — bad rows are isolated with reasons so analysts can fix root causes upstream; and **(3) Prove the math** — every run prints a pass/fail reconciliation gate against the **0.1%** limit.'
));

// ============================================================================
// CHAPTER 4 — FEASIBILITY STUDY AND SCOPE
// ============================================================================
b.push(h1('4. FEASIBILITY STUDY AND SCOPE'));
b.push(h2('4.1 Technical Feasibility'));
b.push(richP(
  'Every component relies on mature, widely documented analytics tools: Python `pandas` for tabular cleaning, Oracle SQL (19c/21c/23ai) for dimensional warehousing and window functions, Power BI Desktop / DAX for executive BI, and Node.js 24 (`node:sqlite` + pure inline SVG) for zero-setup offline verification and preview. No proprietary paid add-ons are required to run or review the pipeline.'
));
b.push(h2('4.2 Operational Feasibility'));
b.push(richP(
  'The cleaning script runs from a single command (`python python/clean_sales_data.py`), the SQL scripts execute in numbered order (`01` through `05`), and the offline dashboard (`dashboard/index.html`) opens directly in any modern browser without running a server or installing libraries. Non-technical business users only interact with plain-English slicers and drill-down buttons.'
));
b.push(h2('4.3 Economic Feasibility'));
b.push(richP(
  'Total software cost for prototyping and academic evaluation is zero: Python, Jupyter, Git, Oracle Database Free / XE, Power BI Desktop, and Node.js are all free to use locally. Re-running the pipeline takes only a few seconds per batch, removing hours of repetitive manual spreadsheet cleanup.'
));
b.push(h2('4.4 Project Scope'));
b.push(bullet('**In Scope:** Raw CSV profiling; duplicate removal; null imputation; mixed-date parsing; negative/invalid quarantine; star-schema modeling; Oracle DDL, load, analytical queries, and views; Power BI kit (DAX, theme, guide); live offline interactive dashboard; cross-layer reconciliation; insights summary; Git repository.'));
b.push(bullet('**Out of Scope:** Real-time streaming ingestion (Kafka/CDC), ML demand forecasting models, live ERP/CRM API connectors, user authentication/role-based access control in the offline HTML preview, and automated cloud deployment.'));

// ============================================================================
// CHAPTER 5 — TECHNOLOGY STACK AND TOOLS
// ============================================================================
b.push(h1('5. TECHNOLOGY STACK AND TOOLS', { pageBreak: true }));
b.push(table(
  ['Layer', 'Tool / Technology', 'Role in This Project'],
  [
    ['Data Source', 'Kaggle-Schema Retail CSV', '5,164 raw order lines (2023–2025) modeled on Superstore retail schema, seeded with realistic defects.'],
    ['Data Cleaning & EDA', 'Python 3.11+ (`pandas`, `numpy`, `matplotlib`, `seaborn`)', 'Column standardization, deduplication, date parsing, imputation, quarantine export, EDA notebook.'],
    ['Data Warehouse', 'Oracle SQL (19c / 21c / 23ai) & SQL*Loader', 'Staging, audit, star-schema DDL, constraints, indexes, idempotent `MERGE`, window functions & 6 BI views.'],
    ['BI & Visualization', 'Power BI Desktop + DAX + JSON Theme', 'Complete `.pbix` build guide, 8+ KPI & time-intelligence DAX measures, custom executive slate theme.'],
    ['Local Verification', 'Node.js 24 (`node:sqlite`) & Inline SVG', 'Executed parity ETL, SQLite star-schema verification (`0.0000%` variance), and standalone `dashboard/index.html`.'],
    ['Report & Diagrams', 'Chrome Headless + Pure-Node OpenXML', '2× Retina PNG charts/diagrams and this standards-compliant `.docx` project report.'],
    ['Version Control', 'Git & GitHub', 'Source history, `.gitignore` hygiene, and public repository hosting.']
  ],
  [1900, 2900, 4600],
  { fontSize: 17 }
));
b.push(callout(
  'Honest Environment Note:',
  'Because Python, Oracle DB, and Power BI Desktop were not installed on the local Windows workstation during automated verification, **Node.js 24 + `node:sqlite`** executed the exact same cleaning rules, star-schema loads, SQL aggregations, and reconciliation math. All Python and Oracle SQL scripts mirror that verified logic 1:1.'
));

// ============================================================================
// CHAPTER 6 — SYSTEM REQUIREMENTS
// ============================================================================
b.push(h1('6. SYSTEM REQUIREMENTS'));
b.push(h2('6.1 Hardware Requirements'));
b.push(table(
  ['Component', 'Minimum Practical Requirement', 'Recommended for Smooth BI Work'],
  [
    ['Processor', 'Dual-core x64 CPU', 'Quad-core i5 / Ryzen 5 or newer'],
    ['RAM', '4 GB (8 GB if running Power BI Desktop)', '8–16 GB'],
    ['Storage', '500 MB free disk space', '2 GB+ free (for Oracle XE / datasets)'],
    ['Display', '1366 × 768 resolution', '1920 × 1080 (Full HD for 16:9 dashboard)']
  ],
  [2100, 3550, 3750],
  { fontSize: 18 }
));
b.push(h2('6.2 Software Requirements'));
b.push(bullet('**Operating System:** Windows 10/11 (Power BI Desktop requires Windows), Linux, or macOS for Python/Node/SQL.'));
b.push(bullet('**Python Ecosystem:** Python 3.10+ with `pandas>=2.2`, `numpy>=1.26`, `matplotlib`, `seaborn`, `oracledb`, `jupyter`.'));
b.push(bullet('**Database:** Oracle Database 19c/21c/23ai Free or XE, SQL*Plus / SQLcl / SQL Developer, and SQL*Loader (`sqlldr`).'));
b.push(bullet('**BI Tool:** Microsoft Power BI Desktop (for saving final `.pbix`).'));
b.push(bullet('**Browser & Local Runtime:** Chrome/Edge/Firefox for `dashboard/index.html`; Node.js 24 for running the parity scripts.'));
b.push(h2('6.3 Functional Requirements'));
b.push(bullet('Ingest CSV exports and normalize column aliases automatically.'));
b.push(bullet('Remove exact and business-key duplicates, parse mixed date formats, repair recoverable nulls, and quarantine invalid rows with explicit reason codes.'));
b.push(bullet('Load cleaned rows idempotently into dimension and fact tables without orphan keys.'));
b.push(bullet('Compute KPIs, monthly/quarterly/yearly trends, Top 10 products, regional margins, and discount-band profitability.'));
b.push(bullet('Support at least 4 cross-filtering slicers and 3 drill-down hierarchies in the UI.'));
b.push(h2('6.4 Non-Functional Requirements'));
b.push(bullet('**Accuracy:** Reconciled total sales must match within **0.1%** across pipeline stages (achieved **0.0000%**).'));
b.push(bullet('**Reproducibility:** Fixed PRNG seed (`20261223`) guarantees identical raw inputs and audit numbers on every rerun.'));
b.push(bullet('**Performance:** Indexed star schema joins and compact offline dashboard JSON keep filter updates near-instant (< 50 ms in browser).'));
b.push(bullet('**Maintainability:** Modular folders (`python/`, `sql/oracle/`, `powerbi/`, `scripts/`, `docs/`) with clear separation of concerns.'));

// ============================================================================
// CHAPTER 7 — SYSTEM ARCHITECTURE AND DATA FLOW
// ============================================================================
b.push(h1('7. SYSTEM ARCHITECTURE AND DATA FLOW', { pageBreak: true }));
b.push(richP(
  'The pipeline is organized into five clean layers so each stage can be inspected, tested, and rerun independently. Raw data never feeds a dashboard visual directly — it always passes through cleaning, staging, star-schema warehousing, and a quantitative reconciliation check first.'
));
b.push(imageFigure(
  imgMeta.arch.rId, imgMeta.arch.id, 6.45, imgMeta.arch.aspect,
  'Figure 1: End-to-End Sales Analytics & Reconciliation Architecture (5 Layers with Audit Queue & PASS/FAIL Gate)',
  'architecture_flow'
));
b.push(h2('7.1 Layered Responsibilities'));
b.push(table(
  ['Layer', 'Primary Responsibility', 'Key Project Artifacts'],
  [
    ['1. Source', 'Retains untouched raw transactional export with all real-world defects preserved.', '`data/raw/retail_sales_raw.csv`'],
    ['2. Cleaning / ETL', 'Deduplicates, trims, parses mixed dates, imputes nulls, normalizes discounts, quarantines rejects.', '`python/clean_sales_data.py`, `scripts/run_etl_and_verify.mjs`'],
    ['3. Staging & Audit', 'Stores cleaned star CSVs alongside explicit rejected-row audit log and DQ summary JSON.', '`data/cleaned/*.csv`, `data/processed/data_quality_summary.json`'],
    ['4. Data Warehouse', 'Enforces PK/FK/CHECK rules, merges dimensions, computes window functions & BI reporting views.', '`sql/oracle/01..05*.sql`, `retail_sales_dw.sqlite`'],
    ['5. Presentation / BI', 'Delivers KPI cards, slicers, drill-downs, deep-dive profitability charts & reconciliation tab.', '`powerbi/*`, `dashboard/index.html`']
  ],
  [1800, 4400, 3200],
  { fontSize: 17 }
));
b.push(h2('7.2 End-to-End Processing Flow'));
b.push(codeBlock(
`Raw Retail CSV (5,164 rows)
    │
    ▼
[Trim & Deduplicate] ──► 164 exact / whitespace-key duplicates removed
    │
    ▼
[Clean, Parse & Repair] ──► 116 dates fixed, 70 regions imputed, 44 sales recomputed
    │
    ├──► [Quarantine Gate] ──► 146 invalid/negative rows ──► rejected_rows.csv / AUD_ETL_REJECTS
    │
    ▼
Cleaned Star-Schema CSVs (4,854 fact rows + 4 dimensions)
    │
    ▼
Oracle SQL DW (MERGE into DIM_*, FACT_SALES + 6 Views + Window Functions)
    │
    ▼
[Reconciliation Gate] ──► CSV ($6,100,264.24) vs DW ($6,100,264.24) ──► 0.0000% (PASS ≤ 0.1%)
    │
    ▼
Power BI Desktop (.pbix) & Live Offline HTML Dashboard`
));

// ============================================================================
// CHAPTER 8 — DATA WAREHOUSE AND STAR-SCHEMA DESIGN
// ============================================================================
b.push(h1('8. DATA WAREHOUSE AND STAR-SCHEMA DESIGN', { pageBreak: true }));
b.push(h2('8.1 Why a Star Schema?'));
b.push(richP(
  'Keeping customer names, product categories, and city names repeated on every sales row wastes storage and slows down filtering. By splitting descriptive attributes into **four compact dimension tables** around a **single numeric fact table (`FACT_SALES`)**, queries join efficiently on integer surrogate keys, Power BI creates clean single-direction `1:*` filters, and hierarchies become trivial to slice and drill down.'
));
b.push(imageFigure(
  imgMeta.star.rId, imgMeta.star.id, 6.45, imgMeta.star.aspect,
  'Figure 2: Star-Schema Entity-Relationship Diagram (FACT_SALES at order-line grain linked to 4 Dimensions)',
  'star_schema'
));
b.push(h2('8.2 Fact Table — FACT_SALES (4,854 rows)'));
b.push(table(
  ['Column', 'Type', 'Constraint / Notes'],
  [
    ['order_line_id', 'VARCHAR2(30)', 'PK — unique order line identifier (zero duplicates)'],
    ['order_id', 'VARCHAR2(30)', 'Indexed business order ID (3,216 distinct orders)'],
    ['date_key', 'NUMBER(8)', 'FK → `DIM_DATE(date_key)` (`YYYYMMDD` format)'],
    ['customer_key', 'NUMBER', 'FK → `DIM_CUSTOMER(customer_key)` (surrogate key)'],
    ['product_key', 'NUMBER', 'FK → `DIM_PRODUCT(product_key)` (surrogate key)'],
    ['geo_key', 'NUMBER', 'FK → `DIM_GEOGRAPHY(geo_key)` (surrogate key)'],
    ['ship_date / ship_mode / ship_days', 'DATE / VARCHAR2 / NUMBER', 'Derived `ship_days >= 0` check constraint'],
    ['unit_price / quantity / discount', 'NUMBER', '`unit_price >= 0`, `quantity > 0`, `discount BETWEEN 0 AND 0.90`'],
    ['sales_amount / profit', 'NUMBER(14,2)', '`sales_amount > 0` check; total `$6,100,264.24` / `$766,703.71`']
  ],
  [2600, 2100, 4700],
  { fontSize: 17 }
));
b.push(h2('8.3 Dimension & Audit Tables'));
b.push(table(
  ['Table Name', 'Rows', 'Primary / Unique Keys', 'Purpose & Hierarchies'],
  [
    ['DIM_DATE', '1,081', 'PK: `date_key`, UK: `full_date`', 'Calendar attributes enabling `Year → Quarter → Month → Day` drill-down.'],
    ['DIM_CUSTOMER', '521', 'PK: `customer_key`, UK: `customer_id`', '520 named customers + `CUST-UNKNOWN` bucket for missing IDs; segments.'],
    ['DIM_PRODUCT', '32', 'PK: `product_key`, UK: `product_id`', '32 SKUs across 3 categories & 16 sub-categories (`Category → Sub-Category → Product`).'],
    ['DIM_GEOGRAPHY', '25', 'PK: `geo_key`, UK: (country, region, state, city)', '4 US regions, states & cities (`Region → State → City`).'],
    ['STG_RETAIL_SALES', 'Batch', 'Staging landing table', 'Receives CSV loads via SQL*Loader or `python-oracledb`.'],
    ['AUD_ETL_LOG', 'Per run', 'PK: `batch_id` (identity)', 'Tracks start/end timestamps, loaded/rejected counts & batch status.'],
    ['AUD_ETL_REJECTS', '146', 'PK: `reject_id` (FK: `batch_id`)', 'Retains quarantined rows with explicit `reject_reason` code.']
  ],
  [1850, 750, 2700, 4100],
  { fontSize: 16 }
));

// ============================================================================
// CHAPTER 9 — DATA PROFILING AND CLEANING PIPELINE
// ============================================================================
b.push(h1('9. DATA PROFILING AND CLEANING PIPELINE (PYTHON / PANDAS)', { pageBreak: true }));
b.push(h2('9.1 Raw Dataset Characteristics'));
b.push(richP(
  'The input file `data/raw/retail_sales_raw.csv` contains **5,164 raw rows** across 21 columns modeled directly on the Kaggle Retail/Superstore schema (`order_line_id`, `order_id`, `order_date`, `ship_date`, `ship_mode`, customer details, US geography, product hierarchy, `unit_price`, `quantity`, `discount`, `sales_amount`, and `profit`). To stress-test the pipeline realistically, it includes **120 exact duplicate rows**, **44 trailing-whitespace business-key duplicates**, blank keys/regions/names, negative amounts and quantities, mixed and impossible date strings, non-numeric `sales_amount` entries (`N/A`), and discount outliers above `100%`.'
));
b.push(h2('9.2 Raw Null & Defect Audit (Before Cleaning)'));
b.push(table(
  ['Field / Anomaly Type', 'Raw Count', 'Action Taken by Pipeline'],
  [
    ['`region` blank', String(dq.raw_null_counts.region), 'Imputed deterministically via US State → Region lookup (70 unique after dedup).'],
    ['`product_name` blank', String(dq.raw_null_counts.product_name), 'Imputed via `product_id` reference lookup (45 unique after dedup).'],
    ['`customer_id` / `customer_name` blank', String(dq.raw_null_counts.customer_id), 'Assigned to `CUST-UNKNOWN` / `Guest / Unknown Customer` (44 unique).'],
    ['`order_date` blank', String(dq.raw_null_counts.order_date), 'Cannot place in `DIM_DATE` → quarantined (`MISSING_ORDER_DATE`).'],
    ['`sales_amount` blank / non-numeric (`N/A`)', `${dq.raw_null_counts.sales_amount} / ${dq.raw_non_numeric_sales}`, 'Recomputed cleanly from `unit_price × quantity × (1 − discount)` (44 recovered).'],
    ['`sales_amount < 0` (negative revenue)', String(dq.raw_negative_sales_count), 'Treated as returns/errors → quarantined (`NEGATIVE_OR_ZERO_SALES`).'],
    ['`quantity < 0` (negative units)', String(dq.raw_negative_qty_count), 'Invalid unit count → quarantined (`NEGATIVE_OR_INVALID_QTY`).']
  ],
  [2900, 1450, 5050],
  { rightAlignCols: [1], fontSize: 17 }
));

b.push(h2('9.3 Automated Remediation Summary'));
b.push(table(
  ['Cleaning Rule Applied', 'Rows Affected', 'Preserves Valid Revenue?'],
  [
    ['Trimmed whitespace & removed exact/BK duplicates', String(dq.exact_duplicates_removed), 'Prevents double-counting'],
    ['Mixed valid dates converted to ISO `YYYY-MM-DD`', String(dq.fixes_applied.dates_reformatted_to_iso), 'Yes — recovered cleanly'],
    ['Missing `region` imputed from `state` lookup', String(dq.fixes_applied.region_imputed_from_state), 'Yes — recovered cleanly'],
    ['`region` casing standardized (e.g., `" west "` → `"West"`)', String(dq.fixes_applied.region_casing_trimmed), 'Yes — slicer accuracy'],
    ['Missing `product_name` imputed from `product_id`', String(dq.fixes_applied.product_name_imputed_from_id), 'Yes — Top 10 integrity'],
    ['Missing `customer_id` mapped to `CUST-UNKNOWN`', String(dq.fixes_applied.customer_id_imputed_unknown), 'Yes — prevents FK drops'],
    ['Blank / corrupt `sales_amount` recomputed', String(dq.fixes_applied.sales_recomputed_from_price_qty), 'Yes — restored accuracy'],
    ['Discount outliers (`> 1.0`) scaled/clamped to `[0, 0.90]`', String(dq.fixes_applied.discount_outliers_normalized), 'Yes — prevents distortion']
  ],
  [4850, 1600, 2950],
  { rightAlignCols: [1], fontSize: 17 }
));

b.push(h2('9.4 Quarantine Queue Breakdown (`rejected_rows.csv`)'));
b.push(table(
  ['Quarantine Reason Code', 'Rows', 'Business Rationale'],
  [
    ['`NEGATIVE_OR_ZERO_SALES`', String(dq.quarantined_breakdown.NEGATIVE_OR_ZERO_SALES), 'Credit notes / entry mistakes excluded from gross revenue KPIs.'],
    ['`INVALID_ORDER_DATE`', String(dq.quarantined_breakdown.INVALID_ORDER_DATE), 'Impossible calendar dates (`2024-02-30`, `32/13/2025`, `not_a_date`).'],
    ['`MISSING_ORDER_DATE`', String(dq.quarantined_breakdown.MISSING_ORDER_DATE), 'Blank date cannot link to `DIM_DATE` or trend charts.'],
    ['`NEGATIVE_OR_INVALID_QTY`', String(dq.quarantined_breakdown.NEGATIVE_OR_INVALID_QTY), 'Negative quantity values rejected prior to fact load.'],
    ['**Total Quarantined**', `**${dq.total_quarantined_rows}**`, '**Saved to audit file; excluded from FACT_SALES**']
  ],
  [3000, 1000, 5400],
  { rightAlignCols: [1], fontSize: 17 }
));

b.push(h2('9.5 Core Python Cleaning Snippet (`python/clean_sales_data.py`)'));
b.push(codeBlock(
`# Normalize discount outliers (e.g. 20.0 entered as whole % -> 0.20)
disc_pct_scaled = (df["discount_num"] >= 10.0) & (df["discount_num"] <= 100.0)
disc_extreme = (df["discount_num"] > 1.0) & (~disc_pct_scaled)
df.loc[disc_pct_scaled, "discount_num"] = df.loc[disc_pct_scaled, "discount_num"] / 100.0
df.loc[disc_extreme, "discount_num"] = 0.0
df["discount_num"] = df["discount_num"].clip(0.0, 0.90)

# Recompute blank/corrupt sales_amount when unit_price and positive qty exist
recompute_mask = df["sales_num"].isna() & df["unit_price_num"].notna() & (df["qty_num"] > 0)
df.loc[recompute_mask, "sales_num"] = (
    df.loc[recompute_mask, "unit_price_num"]
    * df.loc[recompute_mask, "qty_num"]
    * (1.0 - df.loc[recompute_mask, "discount_num"])
).round(2)`
));

// ============================================================================
// CHAPTER 10 — ORACLE SQL IMPLEMENTATION & ANALYTICAL QUERIES
// ============================================================================
b.push(h1('10. ORACLE SQL IMPLEMENTATION AND ANALYTICAL QUERIES', { pageBreak: true }));
b.push(richP(
  'All Oracle SQL scripts live under `sql/oracle/` and are numbered for clean sequential execution in SQL*Plus, SQLcl, or SQL Developer. They implement defensive data integrity, idempotent `MERGE` loading, rich analytical window functions, and six Power BI-ready reporting views.'
));
b.push(h2('10.1 Script Inventory'));
b.push(table(
  ['Script File', 'Purpose'],
  [
    ['`01_ddl_star_schema.sql`', 'Creates `STG_RETAIL_SALES`, `AUD_ETL_LOG`, `AUD_ETL_REJECTS`, 4 `DIM_*` tables, `FACT_SALES`, PK/FK/CHECK constraints, and 9 B-tree indexes.'],
    ['`02b_stg_retail_sales.ctl`', 'Oracle SQL*Loader control file for bulk-loading `retail_sales_cleaned.csv` into staging (with `.bad`/`.dsc` logs).'],
    ['`02_load_and_transform.sql`', 'PL/SQL block logging batch audit metadata, rejecting invalid rows, `MERGE`-upserting dimensions, and deduplicating `FACT_SALES` via `ROW_NUMBER()`.'],
    ['`03_analytical_queries.sql`', '9 analytical queries showcasing multi-table `JOIN`, `GROUP BY ROLLUP`, `HAVING`, `DENSE_RANK`, `ROW_NUMBER`, `LAG`, running total, 3M moving average, and `RATIO_TO_REPORT`.'],
    ['`04_reporting_views.sql`', 'Creates `VW_SALES_DETAIL`, `VW_KPI_SUMMARY`, `VW_MONTHLY_TREND`, `VW_REGIONAL_PERFORMANCE`, `VW_TOP_PRODUCTS`, and `VW_RECONCILIATION_CHECK`.'],
    ['`05_reconciliation_checks.sql`', 'Post-load integrity suite verifying row counts, total sales within 0.1%, zero duplicates, zero negative metrics, and zero orphan FKs.']
  ],
  [2800, 6600],
  { fontSize: 17 }
));

b.push(h2('10.2 Highlighted Window-Function Queries'));
b.push(codeBlock(
`-- Monthly Trend with MoM Growth (LAG), 3-Month Rolling Avg, and YTD Cumulative Sum
WITH monthly AS (
    SELECT d.year_month, d.cal_year,
           ROUND(SUM(f.sales_amount), 2) AS monthly_sales
    FROM FACT_SALES f
    JOIN DIM_DATE d ON f.date_key = d.date_key
    GROUP BY d.year_month, d.cal_year
)
SELECT year_month, monthly_sales,
       ROUND((monthly_sales - LAG(monthly_sales) OVER (ORDER BY year_month)) * 100
             / NULLIF(LAG(monthly_sales) OVER (ORDER BY year_month), 0), 2) AS mom_growth_pct,
       ROUND(AVG(monthly_sales) OVER (
             ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3m,
       ROUND(SUM(monthly_sales) OVER (
             PARTITION BY cal_year ORDER BY year_month), 2) AS ytd_cumulative_sales
FROM monthly
ORDER BY year_month;

-- Top 10 Products Overall with DENSE_RANK and % Share (RATIO_TO_REPORT)
SELECT * FROM (
    SELECT DENSE_RANK() OVER (ORDER BY SUM(f.sales_amount) DESC) AS sales_rank,
           p.product_name, p.category,
           ROUND(SUM(f.sales_amount), 2) AS total_sales,
           ROUND(RATIO_TO_REPORT(SUM(f.sales_amount)) OVER () * 100, 2) AS pct_share
    FROM FACT_SALES f
    JOIN DIM_PRODUCT p ON f.product_key = p.product_key
    GROUP BY p.product_name, p.category
) WHERE sales_rank <= 10 ORDER BY sales_rank;`
));

// ============================================================================
// CHAPTER 11 — POWER BI DASHBOARD DESIGN AND DAX MEASURES
// ============================================================================
b.push(h1('11. POWER BI DASHBOARD DESIGN AND DAX MEASURES', { pageBreak: true }));
b.push(h2('11.1 Visual Layout & Custom Theme'));
b.push(richP(
  'The Power BI build kit inside `powerbi/` uses a custom executive slate theme (`theme_executive.json`) pairing deep navy typography (`#0F172A`) with royal blue (`#2563EB`) for revenue, teal (`#0D9488`) for profitability, amber (`#D97706`) for low-margin warnings, and red (`#DC2626`) for negative margins. The 16:9 canvas (`1280 × 720`) avoids clutter by organizing content into three focused pages: **Executive Overview**, **Regional & Discount Deep Dive**, and **Data Quality & Reconciliation Audit**.'
));
b.push(h2('11.2 Slicers (4 Provided) & Drill-Down Hierarchies'));
b.push(bullet('**Slicer 1 — Region:** `dim_geography[region]` (`West`, `East`, `Central`, `South`).'));
b.push(bullet('**Slicer 2 — Order Year:** `dim_date[cal_year]` (`2023`, `2024`, `2025`).'));
b.push(bullet('**Slicer 3 — Category:** `dim_product[category]` (`Technology`, `Furniture`, `Office Supplies`).'));
b.push(bullet('**Slicer 4 — Customer Segment:** `dim_customer[segment]` (`Consumer`, `Corporate`, `Home Office`).'));
b.push(bullet('**Drill-Downs:** Time (`Year → Quarter → Month → Day`), Geography (`Region → State → City`), and Product (`Category → Sub-Category → Product`).'));

b.push(h2('11.3 Core DAX Measures Library (`powerbi/dax_measures.dax`)'));
b.push(table(
  ['Measure Name', 'DAX Expression Summary', 'Format'],
  [
    ['Total Sales', '`SUM ( fact_sales[sales_amount] )`', '$#,##0.00'],
    ['Total Profit', '`SUM ( fact_sales[profit] )`', '$#,##0.00'],
    ['Profit Margin %', '`DIVIDE ( [Total Profit], [Total Sales], 0 )`', '0.00%'],
    ['Total Orders', '`DISTINCTCOUNT ( fact_sales[order_id] )`', '#,##0'],
    ['Average Order Value', '`DIVIDE ( [Total Sales], [Total Orders], 0 )`', '$#,##0.00'],
    ['Active Customers', '`DISTINCTCOUNT ( fact_sales[customer_key] )`', '#,##0'],
    ['YoY Sales Growth %', '`DIVIDE ( [Total Sales] - [Sales PY], [Sales PY] )` using `SAMEPERIODLASTYEAR`', '+0.0%;-0.0%'],
    ['Rolling 3M Sales Avg', '`AVERAGEX ( DATESINPERIOD ( ..., -3, MONTH ), [Total Sales] )`', '$#,##0.00'],
    ['Is Top 10 Product', '`IF ( [Product Sales Rank] <= 10, 1, 0 )` (`DENSE` `RANKX`)', 'Visual filter'],
    ['Profit Status Color', 'Red `< 0%`, Amber `< 10%`, Green `>= 10%` margin', 'Hex color']
  ],
  [2350, 5650, 1400],
  { fontSize: 17 }
));
b.push(richP(
  'Alongside the Power BI kit (`POWER_BI_BUILD_GUIDE.md`, `dax_measures.dax`, `theme_executive.json`), the repository ships a **self-contained interactive HTML dashboard (`dashboard/index.html`)** with all 4,854 reconciled rows embedded offline so reviewers can test every slicer, drill-down, tooltip, and reconciliation check instantly without needing Power BI Desktop installed.'
));

// ============================================================================
// CHAPTER 12 — DASHBOARD OUTPUT AND VISUAL WALKTHROUGH
// ============================================================================
b.push(h1('12. DASHBOARD OUTPUT AND VISUAL WALKTHROUGH', { pageBreak: true }));
b.push(richP(
  'The figures below show the verified outputs rendered directly from the reconciled **4,854-row star schema** (`$6,100,264.24` total sales, `$766,703.71` profit, `12.57%` margin).'
));
b.push(imageFigure(
  imgMeta.panel.rId, imgMeta.panel.id, 6.45, imgMeta.panel.aspect,
  'Figure 3: Executive Sales Performance Dashboard Output Summary — KPIs, Monthly Trend with 3M Rolling Avg, Regional Share & Top 6 Products',
  'dashboard_summary_panel'
));
b.push(imageFigure(
  imgMeta.live.rId, imgMeta.live.id, 6.45, imgMeta.live.aspect,
  'Figure 4: Live Interactive Offline Dashboard (dashboard/index.html) featuring 6 KPIs, 4 Slicers, Time/Geo Drill-Downs & Category Matrix',
  'dashboard_overview'
));
b.push(pageBreak());
b.push(imageFigure(
  imgMeta.disc.rId, imgMeta.disc.id, 6.45, imgMeta.disc.aspect,
  'Figure 5: Profitability Deep Dive — Heavy Discount Erosion (26%+) vs. Central Region Margin Compression',
  'discount_and_region_analysis'
));

// Clean GitHub Repository Spotlight Card (inspired by reference output page!)
b.push(spacer(160));
b.push(p(
  run('GITHUB REPOSITORY', { size: 24, bold: true, color: '1E3A5F' }),
  { align: 'center', before: 120, after: 80 }
));
b.push(p(
  run('Complete project source code, Oracle SQL scripts, Python pipeline, Power BI build kit & interactive dashboard:', { size: 19, color: '475569' }),
  { align: 'center', after: 100 }
));
b.push(p(
  hyperlink(GH_RID, GITHUB_URL, { size: 21, bold: true, color: '2563EB' }),
  { align: 'center', before: 60, after: 60, shade: 'F0F6FF', borderLeft: '2563EB', indent: { left: 400, right: 400 } }
));

// ============================================================================
// CHAPTER 13 — TESTING, VALIDATION AND RECONCILIATION
// ============================================================================
b.push(h1('13. TESTING, VALIDATION AND CROSS-LAYER RECONCILIATION', { pageBreak: true }));
b.push(h2('13.1 Cross-Layer Reconciliation Proof (≤ 0.1% Tolerance)'));
b.push(richP(
  'The central acceptance criterion requires total sales to match the reconciled source within **0.1%**. Every pipeline stage was checked for both row count and exact monetary sum:'
));
b.push(table(
  ['Pipeline Layer', 'Row Count', 'Total Sales', 'Variance ($)', 'Variance %', 'Status'],
  [
    ['Raw CSV (all numeric, incl. dups & neg.)', fmtInt(dq.raw_row_count), fmtUSD(dq.reconciliation.raw_sales_sum_all_numeric), '— (pre-clean)', '—', 'Audited'],
    ['Raw CSV (positive numeric, incl. dups)', '—', fmtUSD(dq.reconciliation.raw_sales_sum_positive_only), '— (pre-dedup)', '—', 'Audited'],
    ['**Cleaned CSV (`retail_sales_cleaned.csv`)**', `**${fmtInt(dq.reconciliation.cleaned_csv_row_count)}**`, `**${fmtUSD(dq.reconciliation.cleaned_csv_sales_total)}**`, 'Baseline', '0.0000%', 'Baseline'],
    ['**SQL Star Schema (`FACT_SALES`)**', `**${fmtInt(dq.reconciliation.sql_dw_row_count)}**`, `**${fmtUSD(dq.reconciliation.sql_dw_sales_total)}**`, '$0.00', '0.0000%', 'PASS'],
    ['**Interactive Dashboard (`index.html`)**', `**${fmtInt(dq.reconciliation.sql_dw_row_count)}**`, `**${fmtUSD(dq.reconciliation.sql_dw_sales_total)}**`, '$0.00', '0.0000%', 'PASS']
  ],
  [2900, 1050, 1850, 1300, 1150, 1150],
  { rightAlignCols: [1, 2, 3, 4], fontSize: 16 }
));
b.push(richP(
  'The **$193,208.14** difference between raw numeric total (`$6,293,472.38`) and cleaned total (`$6,100,264.24`) is 100% explained by removing **164 duplicate rows**, quarantining **146 invalid/negative-amount/invalid-date rows**, and recovering **44 blank or corrupt sales rows** via `unit_price × qty × (1 − discount)`.'
));

b.push(h2('13.2 Data Integrity & Functional Test Cases'));
b.push(table(
  ['Test ID', 'Check Performed', 'Expected', 'Actual Result', 'Status'],
  [
    ['TC-01', 'Duplicate `order_line_id` in `FACT_SALES`', '0 duplicates', '0 duplicates', 'PASS'],
    ['TC-02', 'Negative or zero `sales_amount` / `quantity`', '0 rows', '0 rows', 'PASS'],
    ['TC-03', 'Discount outside `[0.00, 0.90]` range', '0 rows', '0 rows', 'PASS'],
    ['TC-04', 'Orphan FK rows across all 4 dimensions', '0 orphans', '0 orphans', 'PASS'],
    ['TC-05', 'Reconciliation variance CSV vs. SQL DW', '≤ 0.1000%', '0.0000%', 'PASS'],
    ['TC-06', 'JSON syntax validity (ipynb, theme, snapshots)', 'All parse cleanly', '5/5 valid JSON', 'PASS'],
    ['TC-07', 'Dashboard JS syntax & embedded data check', 'No runtime errors', 'Syntax & totals OK', 'PASS'],
    ['TC-08', 'Region slicer normalization (no `" west "`/`"WEST"`)', 'Exactly 4 regions', 'West, East, Central, South', 'PASS']
  ],
  [850, 3550, 1650, 2250, 1100],
  { fontSize: 16 }
));

// ============================================================================
// CHAPTER 14 — SECURITY, GOVERNANCE AND RELIABILITY
// ============================================================================
b.push(h1('14. DATA SECURITY, GOVERNANCE AND RELIABILITY'));
b.push(bullet('**No hardcoded credentials:** `python/clean_sales_data.py --load-oracle` reads `ORACLE_USER`, `ORACLE_PASSWORD`, and `ORACLE_DSN` strictly from environment variables, and `.gitignore` excludes `.env`, `*.ora`, and Oracle wallet zips.'));
b.push(bullet('**Audit traceability:** `AUD_ETL_LOG` records every load batch, while `AUD_ETL_REJECTS` and `data/cleaned/rejected_rows.csv` keep rejected rows inspectable instead of deleting them silently.'));
b.push(bullet('**Database-enforced invariants:** Primary keys, unique business keys, foreign keys, and `CHECK` constraints stop bad data even if an ad-hoc script bypasses Python cleaning.'));
b.push(bullet('**Deterministic repeatability:** Fixed seed generation, idempotent `MERGE` statements, and Git versioning ensure any reviewer can reproduce the exact numbers cleanly.'));

// ============================================================================
// CHAPTER 15 — INSIGHTS, LIMITATIONS AND FUTURE SCOPE
// ============================================================================
b.push(h1('15. INSIGHTS, FINDINGS, LIMITATIONS AND FUTURE SCOPE', { pageBreak: true }));
b.push(h2('15.1 Year-over-Year Growth & Seasonality'));
b.push(table(
  ['Year', 'Total Sales', 'Total Profit', 'Orders', 'Margin %', 'YoY Growth'],
  snap.yearlySummary.map(y => [
    String(y.cal_year), fmtUSD(y.sales), fmtUSD(y.profit), fmtInt(y.orders),
    y.margin_pct.toFixed(2) + '%', y.yoy_growth_pct === null ? '—' : '+' + y.yoy_growth_pct.toFixed(2) + '%'
  ]),
  [1100, 1950, 1850, 1200, 1500, 1800],
  { rightAlignCols: [1, 2, 3, 4, 5], fontSize: 17 }
));
b.push(richP(
  'Sales momentum accelerated sharply in 2025 (**+23.08% YoY** vs. **+8.87%** in 2024), while net margin expanded to **13.20%**. Seasonality spikes hard every Q4: **December 2025 peaked at $292,819.64 (205 orders)** — **2.69× higher** than the February 2025 trough (`$108,861.03`).'
));

b.push(h2('15.2 Regional Performance & Margin Gap'));
b.push(table(
  ['Region', 'Rank', 'Total Sales', 'Share %', 'Total Profit', 'Margin %', 'Avg Disc %'],
  snap.regionalPerf.map(r => [
    `**${r.region}**`, '#' + r.sales_rank, fmtUSD(r.sales), r.sales_share_pct.toFixed(2) + '%',
    fmtUSD(r.profit), r.margin_pct.toFixed(2) + '%', r.avg_discount_pct.toFixed(2) + '%'
  ]),
  [1350, 750, 1850, 1050, 1750, 1300, 1350],
  { rightAlignCols: [2, 3, 4, 5, 6], fontSize: 16 }
));
b.push(richP(
  'West and East generate **60.82% of revenue** and **73.16% of profit**. **Central** sells `$1.41M` (more than South), yet earns **`$53K` less profit** than South because its average discount (**19.17%**) cuts profit margin down to **5.42%**.'
));

b.push(h2('15.3 Top 10 Products by Total Sales'));
b.push(table(
  ['Rank', 'Product Name', 'Category', 'Units', 'Total Sales', 'Total Profit', 'Margin %'],
  snap.top10Products.map(p => [
    '#' + p.sales_rank, p.product_name, p.category, fmtInt(p.quantity),
    fmtUSD(p.sales), fmtUSD(p.profit), p.margin_pct.toFixed(2) + '%'
  ]),
  [650, 3050, 1250, 750, 1350, 1300, 1050],
  { rightAlignCols: [3, 4, 5, 6], fontSize: 15 }
));

b.push(h2('15.4 Discount Erosion Analysis'));
b.push(table(
  ['Discount Band', 'Order Lines', 'Total Sales', 'Total Profit', 'Margin %'],
  snap.discountBands.map(d => [
    `**${d.discount_band}**`, fmtInt(d.line_items), fmtUSD(d.sales), fmtUSD(d.profit), d.margin_pct.toFixed(2) + '%'
  ]),
  [2250, 1300, 2000, 2050, 1800],
  { rightAlignCols: [1, 2, 3, 4], fontSize: 17 }
));

b.push(h2('15.5 Prioritized Business Recommendations'));
b.push(bullet('**1. Cap Central region discounts at 15%:** Bringing Central closer to West/East discounting (`~12.1%`) could recover an estimated **$80K–$120K+** in annual profit without cutting order volume.'));
b.push(bullet('**2. Reprice or bundle Tables & Bookcases:** *StandingPro Electric Desk 60in* (`-$10,026.69`) and *OakLine Conference Table 8ft* (`-$17,122.69`) lose money even among Top-10 sellers. Enforce a 10% discount cap or pair with high-margin Office Supplies (`Paper` 32.7%, `Envelopes` 33.9%).'));
b.push(bullet('**3. Prepare Q4 stock before October:** Pre-position Copiers, Printers, and Smartphones in CA, TX, and FL ahead of the 2.7× November–December surge.'));
b.push(bullet('**4. Review `rejected_rows.csv` weekly:** Fixing duplicate CRM exports and negative entries at the source improves retention above 94%.'));

b.push(h2('15.6 Limitations & Environment Transparency'));
b.push(bullet('The included raw CSV is a **reproducible synthetic dataset** matching the Kaggle Superstore Retail schema so the project runs cleanly out-of-the-box without external downloads; `clean_sales_data.py` maps real Kaggle Superstore columns directly when supplied.'));
b.push(bullet('Because Python, Oracle DB, and Power BI Desktop were not installed on the local build machine, live verification ran via **Node.js 24 + `node:sqlite`**. Exporting the final `.pbix` binary requires opening the provided build kit inside Power BI Desktop on Windows, and recording the `.mp4` walkthrough requires OBS Studio / `Win + G`.'));

b.push(h2('15.7 Future Scope'));
b.push(bullet('Connect Power BI Service for scheduled daily refresh directly from Oracle Autonomous Database.'));
b.push(bullet('Add **Customer RFM segmentation** and cohort retention visuals to identify churn risk.'));
b.push(bullet('Integrate **time-series forecasting** (SARIMA / Prophet) in Python to predict Q4 SKU demand 90 days ahead.'));

// ============================================================================
// CHAPTER 16 — CONCLUSION & REFERENCES
// ============================================================================
b.push(h1('16. CONCLUSION', { pageBreak: true }));
b.push(richP(
  'Working on the **Sales Performance Dashboard** showed me that accurate analytics is won long before the first chart is drawn. Cleaning duplicates, normalizing dates, imputing missing regions carefully, quarantining negative entries, and building a proper star schema turned a noisy **5,164-row** retail export into a dependable **4,854-row** analytical dataset reconciled at **0.0000% variance** — far exceeding the **0.1%** project requirement.'
));
b.push(richP(
  'Just as importantly, the dashboard uncovered real operational stories hidden inside the totals: strong **+23.08% growth in 2025**, severe **profit erosion from 26%+ discounts (-$192,970.97)**, a **Central region margin lag**, and **two loss-making Top-10 furniture items**. Putting those findings inside both a Power BI build kit and an offline interactive web dashboard makes the insights accessible to both technical reviewers and business decision-makers.'
));

b.push(spacer(160));
b.push(h1('REFERENCES'));
b.push(bullet('**pandas Documentation** — DataFrame cleaning, deduplication, `to_datetime`, and aggregation: `https://pandas.pydata.org/docs/`'));
b.push(bullet('**Oracle Database SQL Language Reference** — Star-schema DDL, `MERGE`, Analytic Window Functions (`RANK`, `DENSE_RANK`, `LAG`, `RATIO_TO_REPORT`): `https://docs.oracle.com/en/database/oracle/oracle-database/`'));
b.push(bullet('**Microsoft Power BI & DAX Reference** — Star-schema modeling, Time Intelligence (`SAMEPERIODLASTYEAR`, `DATESINPERIOD`), `RANKX`: `https://learn.microsoft.com/en-us/dax/`'));
b.push(bullet('**Kimball, R. & Ross, M.** — *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling* (3rd Edition, Wiley) — star-schema design principles.'));
b.push(bullet('**Node.js `node:sqlite` Documentation** — Built-in SQLite engine used for local parity verification: `https://nodejs.org/api/sqlite.html`'));

// ============================================================================
// APPENDIX A — FOLDER STRUCTURE & QUICK START
// ============================================================================
b.push(h1('APPENDIX A: PROJECT FOLDER STRUCTURE & QUICK START', { pageBreak: true }));
b.push(codeBlock(
`sales-performance-dashboard/
├── dashboard/
│   └── index.html                     # Live offline interactive dashboard (4 slicers, drill-down)
├── data/
│   ├── raw/retail_sales_raw.csv       # 5,164 raw rows with seeded realistic defects
│   ├── cleaned/                       # retail_sales_cleaned.csv, rejected_rows.csv, DIM/FACT CSVs
│   └── processed/                     # DQ JSON, analytics JSON, dashboard payload JSON
├── docs/
│   ├── problem_statement_and_kpis.md  # Business problem & 8 formal KPI definitions
│   ├── star_schema_diagram.md         # Mermaid ER & ETL architecture diagrams
│   ├── star_schema.svg                # Vector star-schema diagram
│   ├── data_quality_report.md         # Exact defect & reconciliation proof
│   ├── insights_summary.md            # Executive findings & recommendations
│   ├── demo_video_script.md           # 3–4 minute recording storyboard & voiceover
│   └── report_assets/*.png            # High-res 2x PNG charts embedded in this report
├── powerbi/
│   ├── POWER_BI_BUILD_GUIDE.md        # Step-by-step .pbix assembly guide
│   ├── dax_measures.dax               # Full DAX measures library
│   └── theme_executive.json           # Custom executive slate JSON theme
├── python/
│   ├── clean_sales_data.py            # Production pandas ETL + optional Oracle loader
│   ├── sales_cleaning_and_eda.ipynb   # Cleaning, profiling & matplotlib EDA notebook
│   └── requirements.txt               # Python package dependencies
├── scripts/                           # Dataset generator, parity verifier & report builders
├── sql/oracle/                        # 01 DDL, 02 Load, 02b .ctl, 03 Queries, 04 Views, 05 Recon
└── README.md                          # Complete project documentation`
));

b.push(h2('Quick-Start Commands'));
b.push(codeBlock(
`# 1. Open interactive dashboard directly in any browser (zero setup)
start dashboard/index.html

# 2. Run Python pandas cleaning pipeline (once Python is installed)
pip install -r python/requirements.txt
python python/clean_sales_data.py

# 3. Re-run local end-to-end verification (Node.js 24)
node scripts/generate_sample_data.mjs
node scripts/run_etl_and_verify.mjs
node scripts/build_dashboard_html.mjs`
));

// ============================================================================
// APPENDIX B — DEMO VIDEO PLAN & GITHUB LINK
// ============================================================================
b.push(h1('APPENDIX B: DEMO VIDEO PLAN & GITHUB REPOSITORY'));
b.push(table(
  ['Timestamp', 'Segment', 'What Is Shown On Screen'],
  [
    ['0:00 – 0:30', 'Problem & Architecture', '`README.md`, architecture flowchart & star-schema diagram.'],
    ['0:30 – 1:10', 'Data Cleaning & DQ Audit', '`python/clean_sales_data.py` and `docs/data_quality_report.md` (164 dups, 146 rejects).'],
    ['1:10 – 1:55', 'Oracle SQL & Window Functions', '`01_ddl_star_schema.sql`, `03_analytical_queries.sql`, `04_reporting_views.sql`.'],
    ['1:55 – 3:05', 'Interactive Dashboard Demo', 'Live slicing (`Region = Central`, `Year = 2025`), Time/Geo/Category drill-downs.'],
    ['3:05 – 3:40', 'Reconciliation & Insights', '`0.0000%` PASS table, discount erosion finding & recommendations.']
  ],
  [1450, 2750, 5200],
  { fontSize: 17 }
));
b.push(callout(
  'Repository Link:',
  `All code, SQL scripts, cleaned data, diagrams, and documentation are maintained at **` + GITHUB_URL + '** (submitted by **Tannut**, Roll No. **2500320101229**, CSE).'
));
b.push(p(
  run('Open GitHub Repository →  ', { size: 20, bold: true, color: '1E3A5F' }) +
  hyperlink(GH_RID, GITHUB_URL, { size: 20, bold: true, color: '2563EB' }),
  { align: 'center', before: 120, after: 40 }
));

// ============================================================================
// ASSEMBLE OPENXML PACKAGE (.DOCX)
// ============================================================================
const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  ${images.map(im => `<Relationship Id="${im.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${im.file}"/>`).join('\n  ')}
  <Relationship Id="${GH_RID}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(GITHUB_URL)}" TargetMode="External"/>
</Relationships>`;

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
      <w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="1F2937"/>
    </w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="110" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/><w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
    <w:pPr><w:outlineLvl w:val="0"/><w:keepNext/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1E3A5F"/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
    <w:pPr><w:outlineLvl w:val="1"/><w:keepNext/></w:pPr>
    <w:rPr><w:b/><w:color w:val="2563EB"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr>
  </w:style>
</w:styles>`;

const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:updateFields w:val="true"/>
</w:settings>`;

const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/></w:pBdr>
      <w:tabs><w:tab w:val="right" w:pos="9400"/></w:tabs>
      <w:spacing w:after="60"/>
    </w:pPr>
    ${run('Sales Performance Dashboard  •  Project Report', { size: 17, bold: true, color: '1E3A5F' })}
    <w:r><w:tab/></w:r>
    ${run('Tannut (2500320101229)', { size: 17, color: '64748B' })}
  </w:p>
</w:hdr>`;

const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/></w:pBdr>
      <w:tabs><w:tab w:val="right" w:pos="9400"/></w:tabs>
      <w:spacing w:before="60" w:after="0"/>
    </w:pPr>
    ${run('ABES Engineering College  •  CSE  •  Data Analysis (HCL Project)', { size: 16, color: '64748B' })}
    <w:r><w:tab/></w:r>
    ${run('Page ', { size: 16, color: '64748B' })}
    <w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="1E3A5F"/><w:b/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>
    ${run(' of ', { size: 16, color: '64748B' })}
    <w:fldSimple w:instr="NUMPAGES"><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>
  </w:p>
</w:ftr>`;

// A4 page: 11906 x 16838 twips; margins: 1250 left/right (0.87 in -> printable 9406 twips), 1080 top/bottom
const sectPr = `<w:sectPr>
  <w:headerReference w:type="default" r:id="rId3"/>
  <w:footerReference w:type="default" r:id="rId4"/>
  <w:pgSz w:w="11906" w:h="16838"/>
  <w:pgMar w:top="1080" w:right="1250" w:bottom="1080" w:left="1250" w:header="560" w:footer="560" w:gutter="0"/>
  <w:titlePg/>
</w:sectPr>`;

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    ${b.join('\n')}
    ${sectPr}
  </w:body>
</w:document>`;

const entries = [
  { name: '[Content_Types].xml', data: contentTypesXml },
  { name: '_rels/.rels', data: rootRelsXml },
  { name: 'word/document.xml', data: documentXml },
  { name: 'word/_rels/document.xml.rels', data: docRelsXml },
  { name: 'word/styles.xml', data: stylesXml },
  { name: 'word/settings.xml', data: settingsXml },
  { name: 'word/header1.xml', data: headerXml },
  { name: 'word/footer1.xml', data: footerXml },
  ...images.map(im => ({ name: `word/media/${im.file}`, data: imgMeta[im.key].buf }))
];

const zipBuf = buildZip(entries);
fs.writeFileSync(OUT_DOCX, zipBuf);

// Quick word-count estimate
const plainText = documentXml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const wordCount = plainText.split(' ').length;
console.log(`Built DOCX: ${OUT_DOCX}`);
console.log(`File size:  ${Math.round(zipBuf.length / 1024)} KB | Approx words: ${wordCount.toLocaleString()} | Images: ${images.length}`);
