import * as React from "react";
import * as DocumentPicker from "expo-document-picker";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AppLanguage,
  type Transaction,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

type Translate = (source: string, values?: Readonly<Record<string, string | number>>) => string;

// ─────────── Report data (chart/summary maths) ───────────
type TxType = "sale" | "expense";

interface ReportTx {
  transaction_type: TxType;
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}

type Granularity = "day" | "week" | "month" | "quarter";

interface Bucket {
  key: string;
  label: string;
  sales: number;
  expenses: number;
  net: number;
  cumulative: number;
}

interface CategoryTotal {
  category: string;
  total: number;
  share: number;
  count: number;
  isOther: boolean;
}

interface ReportSummary {
  totalSales: number;
  totalExpenses: number;
  net: number;
  count: number;
  saleCount: number;
  expenseCount: number;
  avgSale: number;
  avgExpense: number;
  /** net / sales, as a percentage; null when there are no sales */
  margin: number | null;
  largestSale: ReportTx | null;
  largestExpense: ReportTx | null;
  firstDate: string;
  lastDate: string;
  granularity: Granularity;
  buckets: Bucket[];
  salesByCategory: CategoryTotal[];
  expensesByCategory: CategoryTotal[];
}

function amountOf(tx: { amount: string }): number {
  const n = Number(tx.amount);
  return Number.isFinite(n) ? n : 0;
}

function parseLocalDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOf(d: Date, g: Granularity): Date {
  if (g === "day") return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (g === "week") return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  if (g === "month") return new Date(d.getFullYear(), d.getMonth(), 1);
  return new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);
}

function next(d: Date, g: Granularity): Date {
  if (g === "day") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  if (g === "week") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
  if (g === "month") return new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return new Date(d.getFullYear(), d.getMonth() + 3, 1);
}

function labelOf(d: Date, g: Granularity): string {
  if (g === "day" || g === "week") return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (g === "month") return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  return `Q${Math.floor(d.getMonth() / 3) + 1} ${String(d.getFullYear()).slice(2)}`;
}

function pickGranularity(min: Date, max: Date): Granularity {
  const span = Math.round((max.getTime() - min.getTime()) / 86_400_000) + 1;
  if (span <= 31) return "day";
  if (span <= 140) return "week";
  const months = (max.getFullYear() - min.getFullYear()) * 12 + max.getMonth() - min.getMonth() + 1;
  return months <= 24 ? "month" : "quarter";
}

function groupByCategory(rows: ReportTx[], limit = 6): CategoryTotal[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const row of rows) {
    const entry = totals.get(row.category) ?? { total: 0, count: 0 };
    entry.total += amountOf(row);
    entry.count += 1;
    totals.set(row.category, entry);
  }
  const sorted = [...totals.entries()].sort((a, b) => b[1].total - a[1].total);
  const sum = sorted.reduce((acc, [, v]) => acc + v.total, 0) || 1;
  const head = sorted.slice(0, limit).map(([category, v]) => ({
    category,
    total: v.total,
    count: v.count,
    share: v.total / sum,
    isOther: false,
  }));
  const rest = sorted.slice(limit);
  if (rest.length > 0) {
    const total = rest.reduce((acc, [, v]) => acc + v.total, 0);
    head.push({
      category: "Other",
      total,
      count: rest.reduce((acc, [, v]) => acc + v.count, 0),
      share: total / sum,
      isOther: true,
    });
  }
  return head;
}

function summarize(rows: ReportTx[]): ReportSummary {
  const sales = rows.filter((r) => r.transaction_type === "sale");
  const expenses = rows.filter((r) => r.transaction_type === "expense");
  const totalSales = sales.reduce((s, r) => s + amountOf(r), 0);
  const totalExpenses = expenses.reduce((s, r) => s + amountOf(r), 0);
  const largest = (list: ReportTx[]) =>
    list.length ? list.reduce((a, b) => (amountOf(b) > amountOf(a) ? b : a)) : null;

  const dates = rows
    .map((r) => parseLocalDate(r.transaction_date))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());

  let granularity: Granularity = "day";
  const buckets: Bucket[] = [];
  if (dates.length > 0) {
    const min = dates[0];
    const max = dates[dates.length - 1];
    granularity = pickGranularity(min, max);
    const index = new Map<string, Bucket>();
    let cur = startOf(min, granularity);
    const end = startOf(max, granularity);
    for (let guard = 0; cur <= end && guard < 5000; guard += 1) {
      const bucket: Bucket = {
        key: isoOf(cur),
        label: labelOf(cur, granularity),
        sales: 0,
        expenses: 0,
        net: 0,
        cumulative: 0,
      };
      index.set(bucket.key, bucket);
      buckets.push(bucket);
      cur = next(cur, granularity);
    }
    for (const row of rows) {
      const d = parseLocalDate(row.transaction_date);
      if (!d) continue;
      const bucket = index.get(isoOf(startOf(d, granularity)));
      if (!bucket) continue;
      if (row.transaction_type === "sale") bucket.sales += amountOf(row);
      else bucket.expenses += amountOf(row);
    }
    let running = 0;
    for (const bucket of buckets) {
      bucket.net = bucket.sales - bucket.expenses;
      running += bucket.net;
      bucket.cumulative = running;
    }
  }

  return {
    totalSales,
    totalExpenses,
    net: totalSales - totalExpenses,
    count: rows.length,
    saleCount: sales.length,
    expenseCount: expenses.length,
    avgSale: sales.length ? totalSales / sales.length : 0,
    avgExpense: expenses.length ? totalExpenses / expenses.length : 0,
    margin: totalSales > 0 ? ((totalSales - totalExpenses) / totalSales) * 100 : null,
    largestSale: largest(sales),
    largestExpense: largest(expenses),
    firstDate: dates.length ? isoOf(dates[0]) : "",
    lastDate: dates.length ? isoOf(dates[dates.length - 1]) : "",
    granularity,
    buckets,
    salesByCategory: groupByCategory(sales),
    expensesByCategory: groupByCategory(expenses),
  };
}

function niceScale(lo: number, hi: number, ticks = 4) {
  if (hi <= lo) hi = lo + 1;
  const raw = (hi - lo) / ticks;
  const exp = Math.floor(Math.log10(raw));
  const f = raw / 10 ** exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  const step = nf * 10 ** exp;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  return { min, max, step, count: Math.max(1, Math.round((max - min) / step)) };
}

function compactNumber(n: number): string {
  const abs = Math.abs(n);
  const trim = (v: number) => String(Number(v.toFixed(Math.abs(v) >= 100 ? 0 : 1)));
  if (abs >= 1e9) return `${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${trim(n / 1e3)}K`;
  return trim(n);
}

const GRANULARITY_LABEL: Record<Granularity, string> = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
  quarter: "Quarterly",
};

// ─────────── PDF report HTML (brand header, logo, KPIs, charts, ledger) ───────────
const BRAND = "#10b981";
const BRAND_DARK = "#047857";
const EXPENSE = "#ea580c";
const NEGATIVE = "#dc2626";
const MUTED = "#6e7a74";
const LINE = "#e2eae6";

const BRAND_NAME = "BizMate AI";
const BRAND_TAGLINE = "smart business record keeping";


interface MobileReportOptions {
  rows: ReportTx[];
  currency: string;
  formatMoney: (amount: string, currency: string) => string;
  t: Translate;
  startDate: string;
  endDate: string;
  typeFilter: "" | "sale" | "expense";
  /** data: URI (recommended) or https URL of the brand logo. Falls back to a drawn mark. */
  logoUri?: string;
  businessName?: string;
}

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function barChartSvg(buckets: Bucket[], t: Translate): string {
  const W = 700;
  const H = 250;
  const L = 52;
  const R = W - 8;
  const T = 10;
  const B = H - 28;
  const maxV = Math.max(0, ...buckets.map((b) => Math.max(b.sales, b.expenses)));
  const scale = niceScale(0, maxV || 1);
  const n = buckets.length;
  const groupW = (R - L) / n;
  const barW = Math.min(groupW * 0.38, 22);
  const y = (v: number) => B - ((v - scale.min) / (scale.max - scale.min)) * (B - T);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif">`;
  for (let i = 0; i <= scale.count; i += 1) {
    const v = scale.min + i * scale.step;
    svg += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${LINE}"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" fill="${MUTED}" text-anchor="end">${compactNumber(v)}</text>`;
  }
  const step = Math.ceil(n / Math.max(2, Math.floor((R - L) / 52)));
  buckets.forEach((b, i) => {
    const cx = L + groupW * (i + 0.5);
    if (b.sales > 0)
      svg += `<rect x="${cx - barW - 0.5}" y="${y(b.sales)}" width="${barW}" height="${Math.max(B - y(b.sales), 1)}" rx="2" fill="${BRAND}"/>`;
    if (b.expenses > 0)
      svg += `<rect x="${cx + 0.5}" y="${y(b.expenses)}" width="${barW}" height="${Math.max(B - y(b.expenses), 1)}" rx="2" fill="${EXPENSE}"/>`;
    if (i % step === 0)
      svg += `<text x="${cx}" y="${B + 16}" font-size="11" fill="${MUTED}" text-anchor="middle">${esc(b.label)}</text>`;
  });
  return `${svg}</svg><div class="legend"><i style="background:${BRAND}"></i>${esc(t("Sales"))}<i style="background:${EXPENSE}"></i>${esc(t("Expenses"))}</div>`;
}

function lineChartSvg(buckets: Bucket[]): string {
  const W = 700;
  const H = 210;
  const L = 52;
  const R = W - 16;
  const T = 16;
  const B = H - 28;
  const vals = buckets.map((b) => b.cumulative);
  const scale = niceScale(Math.min(0, ...vals), Math.max(0, ...vals));
  const n = buckets.length;
  const x = (i: number) => L + ((R - L) * (i + 0.5)) / n;
  const y = (v: number) => B - ((v - scale.min) / (scale.max - scale.min)) * (B - T);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif">`;
  for (let i = 0; i <= scale.count; i += 1) {
    const v = scale.min + i * scale.step;
    svg += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 && scale.min < 0 ? "#96a59e" : LINE}"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" fill="${MUTED}" text-anchor="end">${compactNumber(v)}</text>`;
  }
  svg += `<polyline fill="none" stroke="${BRAND_DARK}" stroke-width="2.5" stroke-linejoin="round" points="${vals.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
  vals.forEach((v, i) => (svg += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${BRAND_DARK}"/>`));
  const step = Math.ceil(n / Math.max(2, Math.floor((R - L) / 52)));
  buckets.forEach((b, i) => {
    if (i % step === 0)
      svg += `<text x="${x(i)}" y="${B + 16}" font-size="11" fill="${MUTED}" text-anchor="middle">${esc(b.label)}</text>`;
  });
  const last = vals[n - 1];
  svg += `<text x="${x(n - 1)}" y="${y(last) - 8}" font-size="12" font-weight="700" fill="${last >= 0 ? BRAND_DARK : NEGATIVE}" text-anchor="end">${compactNumber(last)}</text>`;
  return `${svg}</svg>`;
}

function buildTransactionsReportHtml(opts: MobileReportOptions): string {
  const { rows, currency, t } = opts;
  const S = summarize(rows);
  const money = (n: number) => esc(opts.formatMoney(n.toFixed(2), currency));
  const generated = new Date().toLocaleString();
  const typeLabel =
    opts.typeFilter === "sale" ? t("Sales only") : opts.typeFilter === "expense" ? t("Expenses only") : t("All transactions");
  const period = `${opts.startDate || S.firstDate || "-"} – ${opts.endDate || S.lastDate || "-"}${
    !opts.startDate && !opts.endDate ? ` (${t("all dates")})` : ""
  }`;

  const fallbackMark = `<svg viewBox="0 0 48 48" width="40" height="40"><rect width="48" height="48" rx="10" fill="#fff"/><rect x="10" y="26" width="8" height="12" rx="2" fill="${BRAND}"/><rect x="20" y="18" width="8" height="20" rx="2" fill="${BRAND}"/><rect x="30" y="10" width="8" height="28" rx="2" fill="${BRAND}"/></svg>`;
  const logo = opts.logoUri
    ? `<span class="tile"><img src="${esc(opts.logoUri)}" alt="${BRAND_NAME}"/></span>`
    : `<span class="tile">${fallbackMark}</span>`;

  const kpi = (label: string, value: string, cls: string) =>
    `<div class="kpi ${cls}"><span>${esc(label)}</span><strong>${value}</strong></div>`;
  const stat = (label: string, value: string, sub = "") =>
    `<div class="stat"><span>${esc(label)}</span><strong>${value}</strong>${sub ? `<em>${esc(sub)}</em>` : ""}</div>`;

  const panel = (title: string, items: CategoryTotal[], color: string) =>
    `<div class="panel"><h3 style="border-color:${color}">${esc(title)}</h3>${
      items.length
        ? items
            .map(
              (item) =>
                `<div class="cat"><div class="catrow"><span>${esc(item.isOther ? t("Other") : t(item.category))}</span><b>${money(item.total)} · ${(item.share * 100).toFixed(0)}%</b></div><div class="track"><div style="width:${Math.max(2, item.share * 100).toFixed(1)}%;background:${color}"></div></div></div>`
            )
            .join("")
        : "<p class='muted'>-</p>"
    }</div>`;

  const highlight = (label: string, tx: ReportTx | null, cls: string) =>
    tx
      ? `<div class="hl"><span>${esc(label)}</span><b>${esc(tx.description)}</b><em class="${cls}">${money(Number(tx.amount))} · ${esc(tx.transaction_date)}</em></div>`
      : "";

  const tableRows = rows
    .map((row) => {
      const sale = row.transaction_type === "sale";
      return `<tr><td class="nowrap muted">${esc(row.transaction_date)}</td><td class="${sale ? "sale" : "expense"} strong">${esc(t(sale ? "Sale" : "Expense"))}</td><td>${esc(t(row.category))}</td><td>${esc(row.description)}</td><td class="amt ${sale ? "sale" : ""}">${sale ? "+" : "-"}${esc(opts.formatMoney(row.amount, currency))}</td></tr>`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
@page{margin:14mm 12mm}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#232d28;font-size:12px}
.brand{background:${BRAND};color:#fff;padding:18px 22px;display:flex;align-items:center;gap:14px;border-radius:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.tile{display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;background:#fff;border-radius:11px;flex:none;overflow:hidden}
.tile img{max-width:36px;max-height:36px;object-fit:contain}
.brand h1{margin:0;font-size:24px}.brand p{margin:3px 0 0;font-size:12px;opacity:.92}
.brand .gen{margin-left:auto;text-align:right;font-size:10px;opacity:.95}.brand .gen b{display:block;font-size:11px}
.meta{display:flex;gap:18px;margin:14px 0 12px;flex-wrap:wrap}.meta div span{display:block;font-size:9px;color:${MUTED}}.meta div b{font-size:11.5px}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
.kpi{border-radius:10px;padding:12px 14px;border-left:4px solid ${BRAND_DARK};background:#ecfdf5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.kpi.exp{border-color:${EXPENSE};background:#fff7ed}.kpi.neg{border-color:${NEGATIVE};background:#fef2f2}
.kpi span{display:block;font-size:10px;color:${MUTED}}.kpi strong{display:block;margin-top:6px;font-size:16px;color:${BRAND_DARK}}
.kpi.exp strong{color:${EXPENSE}}.kpi.neg strong{color:${NEGATIVE}}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
.stat{border:1px solid ${LINE};border-radius:9px;padding:9px 11px}.stat span{display:block;font-size:9px;color:${MUTED}}.stat strong{display:block;margin-top:4px;font-size:13px}.stat em{display:block;font-size:8.5px;color:${MUTED};margin-top:2px;font-style:normal}
.hl{display:flex;gap:8px;font-size:11px;margin:3px 0}.hl span{color:${MUTED}}.hl b{flex:1}.hl em{font-style:normal;font-weight:700;white-space:nowrap}
.sale{color:${BRAND_DARK}}.expense{color:${EXPENSE}}.neg{color:${NEGATIVE}}
section{margin-top:18px;page-break-inside:avoid}
h2{font-size:14px;margin:0 0 8px;padding-left:9px;border-left:4px solid ${BRAND};display:flex;justify-content:space-between;align-items:center}
h2 small{font-size:10px;color:${MUTED};font-weight:400}
.legend{font-size:10px;color:${MUTED};margin-top:4px}.legend i{display:inline-block;width:9px;height:9px;margin:0 4px 0 12px;vertical-align:-1px}.legend i:first-child{margin-left:0}
.panels{display:grid;grid-template-columns:1fr 1fr;gap:18px}.panel h3{font-size:12px;margin:0 0 8px;padding-left:8px;border-left:4px solid}
.cat{margin-bottom:8px}.catrow{display:flex;justify-content:space-between;gap:8px;font-size:11px}.catrow b{white-space:nowrap;font-size:10.5px}
.track{height:5px;border-radius:3px;background:${LINE};margin-top:3px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.track div{height:5px;border-radius:3px}
table{width:100%;border-collapse:collapse;font-size:11px}
thead{display:table-header-group}th{background:${BRAND};color:#fff;text-align:left;padding:7px 8px;font-size:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
th.r,td.amt{text-align:right}
td{padding:7px 8px;border-bottom:1px solid ${LINE};vertical-align:top}tr{page-break-inside:avoid}tbody tr:nth-child(even){background:#f8fbf9;-webkit-print-color-adjust:exact;print-color-adjust:exact}
td.amt{white-space:nowrap;font-weight:700}.nowrap{white-space:nowrap}.muted{color:${MUTED}}.strong{font-weight:700}
.totals{margin:12px 0 0 auto;width:55%;font-size:12px}.totals div{display:flex;justify-content:space-between;padding:3px 0}.totals b{font-size:12.5px}
.footer{margin-top:22px;border-top:1px solid ${LINE};padding-top:8px;text-align:center;font-size:9px;color:#88958f}
</style></head><body>
<header class="brand">${logo}<div><h1>${BRAND_NAME}</h1><p>${esc(t("Transaction Report"))}</p></div><div class="gen">${esc(t("Generated"))}<b>${esc(generated)}</b></div></header>
<div class="meta">${opts.businessName ? `<div><span>${esc(t("Business"))}</span><b>${esc(opts.businessName)}</b></div>` : ""}<div><span>${esc(t("Period"))}</span><b>${esc(period)}</b></div><div><span>${esc(t("Showing"))}</span><b>${esc(typeLabel)}</b></div><div><span>${esc(t("Currency"))}</span><b>${esc(currency)}</b></div></div>
<div class="kpis">${kpi(t("Total sales"), money(S.totalSales), "")}${kpi(t("Total expenses"), money(S.totalExpenses), "exp")}${kpi(t("Operating result"), money(S.net), S.net >= 0 ? "" : "neg")}</div>
<div class="stats">${stat(t("Transactions"), String(S.count), `${S.saleCount} ${t("sales")} · ${S.expenseCount} ${t("expenses")}`)}${stat(t("Average sale"), S.saleCount ? money(S.avgSale) : "-")}${stat(t("Average expense"), S.expenseCount ? money(S.avgExpense) : "-")}${stat(t("Profit margin"), S.margin === null ? "-" : `${S.margin.toFixed(1)}%`)}</div>
${highlight(t("Largest sale"), S.largestSale, "sale")}${highlight(t("Largest expense"), S.largestExpense, "expense")}
${S.buckets.length ? `<section><h2>${esc(t("Sales vs expenses"))}<small>${esc(t(GRANULARITY_LABEL[S.granularity]))}</small></h2>${barChartSvg(S.buckets, t)}</section>` : ""}
<section><div class="panels">${panel(t("Sales by category"), S.salesByCategory, BRAND)}${panel(t("Expenses by category"), S.expensesByCategory, EXPENSE)}</div></section>
${S.buckets.length >= 2 ? `<section><h2>${esc(t("Cumulative operating result"))}<small>${esc(t(GRANULARITY_LABEL[S.granularity]))}</small></h2>${lineChartSvg(S.buckets)}</section>` : ""}
<section style="page-break-inside:auto"><h2>${esc(t("All transactions"))}<small>${S.count} ${esc(t("records"))}</small></h2>
<table><thead><tr><th>${esc(t("Date"))}</th><th>${esc(t("Type"))}</th><th>${esc(t("Category"))}</th><th>${esc(t("Description"))}</th><th class="r">${esc(t("Amount"))}</th></tr></thead><tbody>${tableRows}</tbody></table>
<div class="totals"><div><span class="muted">${esc(t("Total sales"))}</span><b class="sale">${money(S.totalSales)}</b></div><div><span class="muted">${esc(t("Total expenses"))}</span><b class="expense">${money(S.totalExpenses)}</b></div><div><span class="muted">${esc(t("Operating result"))}</span><b class="${S.net >= 0 ? "sale" : "neg"}">${money(S.net)}</b></div></div></section>
<div class="footer">${BRAND_NAME} — ${BRAND_TAGLINE}</div>
</body></html>`;
}

// ─────────── Themed calendar date field ───────────
/** Today's date in the local timezone as YYYY-MM-DD (toISOString() would return the UTC date). */
function localISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseISO(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const check = new Date(y, m, d);
  return check.getFullYear() === y && check.getMonth() === m && check.getDate() === d ? { y, m, d } : null;
}

function safeFormat(locale: string, options: Intl.DateTimeFormatOptions, date: Date, fallback: string) {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat("en", options).format(date);
    } catch {
      return fallback;
    }
  }
}

function DateField({
  value,
  onChange,
  palette,
  locale = "en",
  placeholder = "Select date",
  accessibilityLabel,
  clearable = false,
  min,
  max,
  compact = false,
  todayLabel = "Today",
  clearLabel = "Clear",
  closeLabel = "Close",
}: {
  value: string;
  onChange: (value: string) => void;
  palette: MobilePalette;
  locale?: string;
  placeholder?: string;
  accessibilityLabel: string;
  clearable?: boolean;
  min?: string;
  max?: string;
  compact?: boolean;
  todayLabel?: string;
  clearLabel?: string;
  closeLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState({ y: 2000, m: 0 });
  const today = localISODate();
  const parsed = parseISO(value);

  function openPicker() {
    const base = parsed ?? parseISO(today)!;
    setView({ y: base.y, m: base.m });
    setOpen(true);
  }

  function shift(delta: number) {
    setView((prev) => {
      const next = new Date(prev.y, prev.m + delta, 1);
      return { y: next.getFullYear(), m: next.getMonth() };
    });
  }

  const disabled = (iso: string) => Boolean((min && iso < min) || (max && iso > max));
  const display = parsed
    ? safeFormat(locale, { day: "numeric", month: "short", year: "numeric" }, new Date(parsed.y, parsed.m, parsed.d), value)
    : "";
  const monthLabel = safeFormat(locale, { month: "long", year: "numeric" }, new Date(view.y, view.m, 1), `${view.y}-${view.m + 1}`);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    safeFormat(locale, { weekday: "narrow" }, new Date(2024, 0, 8 + i), "·")
  ); // Monday first
  const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={openPicker}
        style={[
          dateStyles.field,
          compact ? dateStyles.fieldCompact : null,
          { borderColor: palette.border, backgroundColor: "rgba(127,127,127,0.05)" },
        ]}
      >
        <Ionicons name="calendar-outline" size={compact ? 14 : 16} color={palette.primary} />
        <Text
          numberOfLines={1}
          style={{ flex: 1, color: display ? palette.text : palette.muted, fontSize: compact ? 11 : 13 }}
        >
          {display || placeholder}
        </Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={dateStyles.backdrop} onPress={() => setOpen(false)} accessibilityLabel={closeLabel}>
          <Pressable
            onPress={() => undefined}
            style={[dateStyles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <View style={dateStyles.header}>
              <Pressable onPress={() => shift(-12)} hitSlop={8} accessibilityLabel="Previous year" style={dateStyles.navBtn}>
                <Ionicons name="play-back-outline" size={16} color={palette.muted} />
              </Pressable>
              <Pressable onPress={() => shift(-1)} hitSlop={8} accessibilityLabel="Previous month" style={dateStyles.navBtn}>
                <Ionicons name="chevron-back" size={18} color={palette.text} />
              </Pressable>
              <Text style={[dateStyles.month, { color: palette.text }]}>{monthLabel}</Text>
              <Pressable onPress={() => shift(1)} hitSlop={8} accessibilityLabel="Next month" style={dateStyles.navBtn}>
                <Ionicons name="chevron-forward" size={18} color={palette.text} />
              </Pressable>
              <Pressable onPress={() => shift(12)} hitSlop={8} accessibilityLabel="Next year" style={dateStyles.navBtn}>
                <Ionicons name="play-forward-outline" size={16} color={palette.muted} />
              </Pressable>
            </View>

            <View style={dateStyles.row}>
              {weekdays.map((label, i) => (
                <Text key={i} style={[dateStyles.weekday, { color: palette.muted }]}>
                  {label}
                </Text>
              ))}
            </View>

            <View style={dateStyles.row}>
              {cells.map((day, i) => {
                if (day === null) return <View key={`b${i}`} style={dateStyles.cell} />;
                const iso = localISODate(new Date(view.y, view.m, day));
                const isSelected = iso === value;
                const isToday = iso === today;
                const isDisabled = disabled(iso);
                return (
                  <View key={iso} style={dateStyles.cell}>
                    <Pressable
                      disabled={isDisabled}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                      accessibilityLabel={safeFormat(locale, { dateStyle: "full" }, new Date(view.y, view.m, day), iso)}
                      onPress={() => {
                        onChange(iso);
                        setOpen(false);
                      }}
                      style={[
                        dateStyles.day,
                        isSelected ? { backgroundColor: palette.primary } : null,
                        !isSelected && isToday ? { borderWidth: 1, borderColor: palette.primary } : null,
                        isDisabled ? { opacity: 0.3 } : null,
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected || isToday ? "700" : "500",
                          color: isSelected ? palette.primaryText : isToday ? palette.primary : palette.text,
                        }}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={[dateStyles.footer, { borderTopColor: palette.border }]}>
              <Pressable
                disabled={disabled(today)}
                onPress={() => {
                  onChange(today);
                  setOpen(false);
                }}
                style={dateStyles.footerBtn}
              >
                <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12, opacity: disabled(today) ? 0.4 : 1 }}>
                  {todayLabel}
                </Text>
              </Pressable>
              {clearable && value ? (
                <Pressable
                  onPress={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  style={dateStyles.footerBtn}
                >
                  <Text style={{ color: palette.muted, fontWeight: "700", fontSize: 12 }}>{clearLabel}</Text>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const dateStyles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 43,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  fieldCompact: { flex: 1, height: 38, borderRadius: 10, paddingHorizontal: 9, marginBottom: 0 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 20 },
  sheet: { width: "100%", maxWidth: 340, borderWidth: 1, borderRadius: 18, padding: 14 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  navBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  month: { flex: 1, textAlign: "center", fontSize: 14, fontWeight: "700", textTransform: "capitalize" },
  row: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { width: `${100 / 7}%`, textAlign: "center", fontSize: 10, fontWeight: "700", paddingBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, marginTop: 8, paddingTop: 8 },
  footerBtn: { paddingHorizontal: 8, paddingVertical: 6 },
});

// ─────────── Screen ───────────
interface FormState {
  transaction_type: TransactionType;
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}

export function TransactionsScreen({
  palette,
  language,
  businessId,
  currency,
  token,
  onGoCapture,
  logoUri,
}: {
  palette: MobilePalette;
  language: AppLanguage;
  businessId: string;
  currency: string;
  token: string;
  onGoCapture: () => void;
  /** Brand logo for the PDF export: a data: URI (recommended) or https URL. Falls back to a drawn mark. */
  logoUri?: string;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [today] = React.useState(() => localISODate());
  const [rows, setRows] = React.useState<Transaction[]>([]);
  const [docMap, setDocMap] = React.useState<Record<string, string>>({});
  const [filter, setFilter] = React.useState<TransactionType | "">("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [filterPopoverOpen, setFilterPopoverOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [exportMenuOpen, setExportMenuOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>({
    transaction_type: "sale",
    amount: "",
    category: SALE_CATEGORIES[0],
    transaction_date: today,
    description: "",
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [transactions, docs] = await Promise.all([
        api.listTransactions(businessId, token, {
          transaction_type: filter,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        }),
        api.listDocuments(businessId, token).catch(() => []),
      ]);
      const map: Record<string, string> = {};
      for (const doc of docs) {
        if (doc.transaction_id) map[doc.transaction_id] = doc.id;
      }
      setRows(transactions);
      setDocMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [businessId, endDate, filter, startDate, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openNewForm(type: TransactionType) {
    setEditingId(null);
    setForm({
      transaction_type: type,
      amount: "",
      category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
      transaction_date: today,
      description: "",
    });
    setShowForm(true);
    setFormError(null);
    setError(null);
    setSuccess(null);
  }

  function openEditForm(transaction: Transaction) {
    setEditingId(transaction.id);
    setForm({
      transaction_type: transaction.transaction_type,
      amount: transaction.amount,
      category: transaction.category,
      transaction_date: transaction.transaction_date,
      description: transaction.description,
    });
    setShowForm(true);
    setFormError(null);
    setError(null);
    setSuccess(null);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  }

  async function handleSubmit() {
    setSaving(true);
    setFormError(null);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        transaction_type: form.transaction_type,
        amount: form.amount.trim(),
        category: form.category,
        transaction_date: form.transaction_date,
        description: form.description.trim(),
      };
      if (editingId) {
        await api.updateTransaction(editingId, token, payload);
        setSuccess(t("Transaction updated."));
      } else {
        await api.createTransaction(businessId, token, payload);
        setSuccess(t("Transaction saved."));
      }
      closeForm();
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t("Unable to save transaction."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(id: string) {
    setDeletingId(id);
    setError(null);
    setSuccess(null);
    try {
      await api.deleteTransaction(id, token);
      setSuccess(t("Transaction deleted."));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to delete transaction."));
    } finally {
      setDeletingId(null);
    }
  }

  function confirmDelete(transaction: Transaction) {
    Alert.alert(
      t("Delete transaction?"),
      t('Delete "{description}" from your ledger?', { description: transaction.description }),
      [
        { text: t("Cancel"), style: "cancel" },
        { text: t("Delete"), style: "destructive", onPress: () => void deleteTransaction(transaction.id) },
      ]
    );
  }

  async function openReceipt(docId: string) {
    try {
      const result = await api.getDocumentSignedUrl(businessId, token, docId);
      await Linking.openURL(result.signed_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to open linked receipt."));
    }
  }

  function parseCsvLine(line: string): string[] {
    const values: string[] = [];
    let current = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (quoted && line[i + 1] === '"') { current += '"'; i += 1; }
        else quoted = !quoted;
      } else if (char === "," && !quoted) {
        values.push(current.trim()); current = "";
      } else current += char;
    }
    values.push(current.trim());
    return values;
  }

  async function importCsv() {
    setError(null); setSuccess(null); setImporting(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: "text/csv", copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets[0]?.uri) return;
      const response = await fetch(picked.assets[0].uri);
      const text = await response.text();
      const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
      if (lines.length < 2) throw new Error(t("The CSV file does not contain any transaction rows."));
      const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase().replace(/[^a-z]/g, ""));
      const find = (names: string[]) => headers.findIndex((header) => names.includes(header));
      const di = find(["date", "transactiondate"]), ti = find(["type", "transactiontype"]), ci = find(["category"]), xi = find(["description", "details"]), ai = find(["amount", "total"]);
      if (di < 0 || ti < 0 || ci < 0 || xi < 0 || ai < 0) throw new Error(t("CSV headers must include Date, Type, Category, Description, and Amount."));
      let imported = 0;
      for (const line of lines.slice(1)) {
        const values = parseCsvLine(line);
        const rawType = values[ti]?.trim().toLowerCase() ?? "";
        const transactionType: TransactionType | null = rawType.startsWith("sale") ? "sale" : rawType.startsWith("expense") ? "expense" : null;
        const amount = values[ai]?.replace(/,/g, "").trim();
        const transactionDate = values[di]?.trim();
        const description = values[xi]?.trim();
        const category = values[ci]?.trim();
        if (!transactionType || !amount || !transactionDate || !description || !category || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) continue;
        await api.createTransaction(businessId, token, { transaction_type: transactionType, amount, category, transaction_date: transactionDate, description });
        imported += 1;
      }
      if (!imported) throw new Error(t("No valid transaction rows were found in the CSV file."));
      setSuccess(t("Imported {count} transactions.", { count: imported }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to import CSV."));
    } finally {
      setImporting(false);
    }
  }

  async function exportCsv() {
    const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const header = [t("Date"), t("Type"), t("Category"), t("Description"), t("Amount"), t("Currency")].map(escapeCsv).join(",");
    const body = rows.map((row) => [row.transaction_date, row.transaction_type, row.category, row.description, row.amount, currency].map(escapeCsv).join(","));
    try {
      await Share.share({ title: `bizmate-transactions-${today}.csv`, message: [header, ...body].join("\r\n") });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to share the CSV export."));
    }
  }

  async function exportPdf() {
    setError(null);
    setExporting(true);
    try {
      const html = buildTransactionsReportHtml({
        rows,
        currency,
        formatMoney,
        t,
        startDate,
        endDate,
        typeFilter: filter,
        logoUri,
      });
      const file = await Print.printToFileAsync({ html, base64: false, width: 595, height: 842 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", dialogTitle: "BizMate AI Transaction Report" });
      } else {
        setError(t("PDF sharing is not available on this device."));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to export PDF."));
    } finally {
      setExporting(false);
    }
  }

  const totals = React.useMemo(() => {
    let sales = 0;
    let expenses = 0;
    for (const row of rows) {
      const n = Number(row.amount) || 0;
      if (row.transaction_type === "sale") sales += n;
      else expenses += n;
    }
    return { sales, expenses, net: sales - expenses };
  }, [rows]);

  const categories =
    form.transaction_type === "sale" ? SALE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      <View style={styles.toolbar}>
        <View style={styles.buttonRow}>
          <Pressable onPress={() => openNewForm("sale")} style={[styles.primaryBtn, styles.gridBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "700" }}>+ {t("Add Sale")}</Text>
          </Pressable>
          <Pressable onPress={() => openNewForm("expense")} style={[styles.outlineBtn, styles.gridBtn, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>+ {t("Add Expense")}</Text>
          </Pressable>
        </View>
        <View style={styles.buttonRow}>
          <Pressable disabled={importing} onPress={() => void importCsv()} style={[styles.outlineBtn, styles.gridBtn, { borderColor: palette.border }]}>
            {importing ? <ActivityIndicator size="small" color={palette.primary} /> : <Ionicons name="cloud-upload-outline" size={14} color={palette.text} />}
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{importing ? t("Importing...") : t("Import CSV")}</Text>
          </Pressable>
          <Pressable
            disabled={rows.length === 0 || exporting}
            onPress={() => setExportMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t("Export")}
            style={[styles.outlineBtn, styles.gridBtn, { borderColor: palette.border, opacity: rows.length && !exporting ? 1 : 0.5 }]}
          >
            {exporting ? <ActivityIndicator size="small" color={palette.primary} /> : <Ionicons name="download-outline" size={14} color={palette.text} />}
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{t("Export")}</Text>
            <Ionicons name="chevron-down" size={13} color={palette.muted} />
          </Pressable>
        </View>
        <Pressable onPress={onGoCapture} style={{ alignSelf: "flex-start", paddingVertical: 3 }}>
          <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>{t("Open AI Capture →")}</Text>
        </Pressable>
      </View>

      {!loading && rows.length > 0 ? (
        <View style={styles.summaryRow}>
          {[
            { label: t("Sales"), value: totals.sales, color: palette.primary },
            { label: t("Expenses"), value: totals.expenses, color: palette.danger },
            { label: t("Net"), value: totals.net, color: totals.net >= 0 ? palette.primary : palette.danger },
          ].map((item) => (
            <View key={item.label} style={[styles.summaryCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={{ color: palette.muted, fontSize: 10 }}>{item.label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: item.color, fontSize: 13, fontWeight: "700", marginTop: 3 }}>
                {formatMoney(item.value.toFixed(2), currency)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {success ? (
        <View style={[styles.notice, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
          <Text style={{ color: palette.accentText, fontSize: 12 }}>{success}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.notice, { borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
        </View>
      ) : null}

      <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => { if (!saving) closeForm(); }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => { if (!saving) closeForm(); }} accessibilityLabel={t("Cancel")} />
          <View style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  {editingId ? t("Edit Transaction") : form.transaction_type === "sale" ? t("Add Sale") : t("Add Expense")}
                </Text>
                <Text style={[styles.description, { color: palette.muted, marginBottom: 0 }]}>{t("All amounts are recorded in {currency}.", { currency })}</Text>
              </View>
              <Pressable disabled={saving} onPress={closeForm} hitSlop={10} accessibilityLabel={t("Cancel")}>
                <Ionicons name="close" size={22} color={palette.muted} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 6 }}>
              <Text style={[styles.label, { color: palette.text }]}>{t("Type")}</Text>
              <View style={[styles.buttonRow, { marginBottom: 10 }]}>
                {(["sale", "expense"] as const).map((type) => (
                  <Pressable
                    key={type}
                    onPress={() => setForm({
                      ...form,
                      transaction_type: type,
                      category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                    })}
                    style={[styles.chip, { flex: 1, backgroundColor: form.transaction_type === type ? palette.accent : palette.secondary, borderColor: form.transaction_type === type ? palette.primary : palette.border }]}
                  >
                    <Text style={{ color: palette.text, textAlign: "center", fontSize: 12, fontWeight: "700" }}>
                      {type === "sale" ? t("Sale") : t("Expense")}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.label, { color: palette.text }]}>{t("Amount ({currency})", { currency })}</Text>
              <TextInput
                accessibilityLabel={t("Amount ({currency})", { currency })}
                placeholder="0.00"
                placeholderTextColor={palette.muted}
                keyboardType="decimal-pad"
                value={form.amount}
                onChangeText={(value) => setForm({ ...form, amount: value })}
                style={[styles.input, { borderColor: palette.border, color: palette.text }]}
              />
              <Text style={[styles.label, { color: palette.text }]}>{t("Category")}</Text>
              <View style={[styles.filterRow, { marginBottom: 10 }]}>
                {categories.map((category) => (
                  <Pressable
                    key={category}
                    onPress={() => setForm({ ...form, category })}
                    style={[styles.chip, { backgroundColor: form.category === category ? palette.accent : palette.secondary, borderColor: form.category === category ? palette.primary : palette.border }]}
                  >
                    <Text style={{ color: palette.text, fontSize: 11 }}>{t(category)}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.label, { color: palette.text }]}>{t("Date")}</Text>
              <DateField
                palette={palette}
                locale={language}
                accessibilityLabel={t("Transaction date")}
                placeholder={t("Select date")}
                value={form.transaction_date}
                onChange={(value) => setForm({ ...form, transaction_date: value })}
                todayLabel={t("Today")}
              />
              <Text style={[styles.label, { color: palette.text }]}>{t("Description")}</Text>
              <TextInput
                accessibilityLabel={t("Description")}
                placeholder={t("e.g., Morning retail grocery sales")}
                placeholderTextColor={palette.muted}
                value={form.description}
                onChangeText={(value) => setForm({ ...form, description: value })}
                style={[styles.input, { borderColor: palette.border, color: palette.text }]}
              />
              {formError ? (
                <View style={[styles.notice, { borderColor: palette.danger, marginBottom: 10 }]}>
                  <Text style={{ color: palette.danger, fontSize: 12 }}>{formError}</Text>
                </View>
              ) : null}
            </ScrollView>
            <View style={styles.buttonRow}>
              <Pressable disabled={saving} onPress={closeForm} style={[styles.outlineBtn, { flex: 1, borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}>{t("Cancel")}</Text>
              </Pressable>
              <Pressable
                disabled={saving || !form.amount.trim() || !form.description.trim() || !form.transaction_date}
                onPress={() => void handleSubmit()}
                style={[styles.primaryBtn, { flex: 2, backgroundColor: palette.primary, opacity: saving || !form.amount.trim() || !form.description.trim() || !form.transaction_date ? 0.5 : 1 }]}
              >
                {saving ? <ActivityIndicator color={palette.primaryText} /> : (
                  <Text style={{ color: palette.primaryText, textAlign: "center", fontSize: 12, fontWeight: "700" }}>
                    {editingId ? t("Update transaction") : t("Save transaction")}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={exportMenuOpen} transparent animationType="fade" onRequestClose={() => setExportMenuOpen(false)}>
        <Pressable style={[styles.modalRoot, styles.backdropFill, { justifyContent: "flex-end" }]} onPress={() => setExportMenuOpen(false)}>
          <Pressable onPress={() => undefined} style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 8 }]}>{t("Export")}</Text>
            {([
              { key: "csv", icon: "grid-outline", title: t("Export CSV"), sub: t("Spreadsheet data"), run: exportCsv },
              { key: "pdf", icon: "document-text-outline", title: t("Export PDF"), sub: t("Report with charts"), run: exportPdf },
            ] as const).map((item) => (
              <Pressable
                key={item.key}
                onPress={() => { setExportMenuOpen(false); void item.run(); }}
                style={[styles.exportMenuItem, { borderColor: palette.border }]}
              >
                <View style={[styles.exportIcon, { backgroundColor: palette.accent }]}>
                  <Ionicons name={item.icon} size={17} color={palette.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: "700" }}>{item.title}</Text>
                  <Text style={{ color: palette.muted, fontSize: 11, marginTop: 1 }}>{item.sub}</Text>
                </View>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.ledgerHeader}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t("Ledger Records")}</Text>
          <Pressable
            onPress={() => setFilterPopoverOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={t("Filter:")}
            accessibilityState={{ expanded: filterPopoverOpen }}
            style={[styles.filterButton, { borderColor: palette.border, backgroundColor: palette.card }]}
          >
            <Ionicons name="filter-outline" size={18} color={palette.text} />
          </Pressable>
        </View>
        <Text style={[styles.description, { color: palette.muted }]}>
          {t("{count} confirmed record{plural}", {
            count: rows.length,
            plural: rows.length === 1 ? "" : "s",
          })}
        </Text>
        {filterPopoverOpen ? (
          <View style={[styles.filterPopover, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sectionTitle, { color: palette.text, flex: 1 }]}>{t("Filter:")}</Text>
              <Pressable
                onPress={() => setFilterPopoverOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t("Close")}
                hitSlop={8}
              >
                <Ionicons name="close" size={20} color={palette.muted} />
              </Pressable>
            </View>
            <View style={styles.filterRow}>
              {(["", "sale", "expense"] as const).map((value) => (
                <Pressable
                  key={value || "all"}
                  onPress={() => setFilter(value)}
                  style={[
                    styles.chip,
                    styles.filterChip,
                    {
                      backgroundColor: filter === value ? palette.primary : palette.card,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={{ color: filter === value ? palette.primaryText : palette.text, fontSize: 12, fontWeight: "600", textAlign: "center" }}>
                    {value === "" ? t("All types") : value === "sale" ? t("Sales") : t("Expenses")}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.dateRow}>
              <DateField
                compact
                clearable
                palette={palette}
                locale={language}
                accessibilityLabel={t("Start date")}
                placeholder={t("Start date")}
                value={startDate}
                onChange={setStartDate}
                max={endDate || undefined}
                todayLabel={t("Today")}
                clearLabel={t("Clear")}
              />
              <DateField
                compact
                clearable
                palette={palette}
                locale={language}
                accessibilityLabel={t("End date")}
                placeholder={t("End date")}
                value={endDate}
                onChange={setEndDate}
                min={startDate || undefined}
                todayLabel={t("Today")}
                clearLabel={t("Clear")}
              />
            </View>
            {filter || startDate || endDate ? (
              <Pressable
                onPress={() => { setFilter(""); setStartDate(""); setEndDate(""); }}
                style={{ alignSelf: "flex-end", paddingVertical: 2 }}
              >
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{t("Clear")}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {loading && rows.length === 0 ? (
          <ActivityIndicator color={palette.primary} style={{ marginTop: 24 }} />
        ) : rows.length === 0 ? (
          <Text style={[styles.empty, { color: palette.muted }]}>
            {t("No matching transactions found. Add a sale or expense above, or clear active filters.")}
          </Text>
        ) : rows.map((transaction) => (
          <View key={transaction.id} style={[styles.txRow, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>{transaction.description}</Text>
              <Text style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>
                {transaction.transaction_date} · {t(transaction.category)} · {t(transaction.transaction_type === "sale" ? "Sale" : "Expense")}
              </Text>
              <View style={styles.actions}>
                {docMap[transaction.id] ? (
                  <Pressable onPress={() => void openReceipt(docMap[transaction.id])} hitSlop={6} style={styles.actionButton}>
                    <Ionicons name="document-text-outline" size={15} color={palette.primary} />
                    <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "600" }}>{t("Receipt")}</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => openEditForm(transaction)} hitSlop={6} style={styles.actionButton}>
                  <Ionicons name="create-outline" size={15} color={palette.muted} />
                  <Text style={{ color: palette.muted, fontSize: 11 }}>{t("Edit")}</Text>
                </Pressable>
                <Pressable disabled={deletingId === transaction.id} onPress={() => confirmDelete(transaction)} hitSlop={6} style={styles.actionButton}>
                  {deletingId === transaction.id ? (
                    <ActivityIndicator size="small" color={palette.danger} />
                  ) : <Ionicons name="trash-outline" size={15} color={palette.danger} />}
                  <Text style={{ color: palette.danger, fontSize: 11 }}>{t("Delete")}</Text>
                </Pressable>
              </View>
            </View>
            <Text style={{ color: transaction.transaction_type === "sale" ? palette.primary : palette.text, fontWeight: "700", fontSize: 12 }}>
              {transaction.transaction_type === "sale" ? "+" : "-"}{formatMoney(transaction.amount, currency)}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12 },
  toolbar: { gap: 9 },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  primaryBtn: { minHeight: 42, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, alignItems: "center", justifyContent: "center" },
  outlineBtn: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  gridBtn: { flex: 1, minWidth: 0 },
  filterChip: { flexGrow: 1, flexBasis: 0, alignItems: "center", paddingVertical: 8 },
  ledgerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  filterButton: { width: 36, height: 36, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  filterPopover: { position: "absolute", top: 48, right: 12, zIndex: 10, elevation: 10, width: 280, maxWidth: "90%", borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  summaryRow: { flexDirection: "row", gap: 8 },
  summaryCard: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, padding: 10 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dateInput: { flex: 1, height: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, fontSize: 10, backgroundColor: "rgba(127, 127, 127, 0.05)" },
  notice: { borderWidth: 1, borderRadius: 12, padding: 11 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  description: { fontSize: 11, marginTop: 3, marginBottom: 8 },
  label: { fontSize: 11, fontWeight: "700", marginBottom: 6 },
  input: { height: 43, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, marginBottom: 10, fontSize: 13 },
  empty: { textAlign: "center", paddingVertical: 20, fontSize: 12 },
  txRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, paddingVertical: 10, gap: 8 },
  actions: { flexDirection: "row", gap: 18, marginTop: 6 },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  backdropFill: { backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { maxHeight: "92%", borderWidth: 1, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 24, gap: 10 },
  sheetHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 4 },
  exportMenuItem: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 12, padding: 11 },
  exportIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
