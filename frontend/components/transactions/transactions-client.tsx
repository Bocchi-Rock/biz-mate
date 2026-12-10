"use client";

import * as React from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  FileText,
  Filter,
  Loader2,
  Pencil,
  Plus,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { jsPDF } from "jspdf";
import {
  createTransaction,
  deleteTransaction,
  formatMoney,
  getDocumentSignedUrl,
  listDocuments,
  listTransactions,
  updateTransaction,
} from "@/lib/api";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type Transaction,
  type TransactionType,
} from "@/types/database";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "@/components/shared/state-feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Translate = (source: string, values?: Record<string, string | number>) => string;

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

// ─────────── PDF report (brand header, logo, KPIs, charts, ledger) ───────────
const BRAND_NAME = "BizMate AI";
const BRAND_TAGLINE = "smart business record keeping";

type RGB = [number, number, number];
const BRAND: RGB = [16, 185, 129];
const BRAND_DARK: RGB = [5, 120, 87];
const BRAND_TINT: RGB = [236, 253, 245];
const EXPENSE: RGB = [234, 88, 12];
const EXPENSE_TINT: RGB = [255, 247, 237];
const NEGATIVE: RGB = [220, 38, 38];
const NEGATIVE_TINT: RGB = [254, 242, 242];
const INK: RGB = [35, 45, 40];
const MUTED: RGB = [110, 122, 116];
const LINE: RGB = [226, 234, 230];
const ZEBRA: RGB = [248, 251, 249];

const PW = 210;
const M = 14;
const CW = PW - M * 2;
const BOTTOM = 282;


interface ReportLogo {
  dataUrl: string;
  width: number;
  height: number;
}

interface TransactionsPdfOptions {
  transactions: ReportTx[];
  currency: string;
  formatMoney: (amount: string, currency: string) => string;
  t: Translate;
  startDate: string;
  endDate: string;
  typeFilter: "" | "sale" | "expense";
  /** URL of the brand logo (png / jpg / webp / svg). Falls back to a drawn mark if it can't load. */
  logoUrl?: string;
  businessName?: string;
  fileName?: string;
}

/** Fetches an image and normalises it to a PNG data URL jsPDF can embed. */
async function loadLogo(url?: string): Promise<ReportLogo | null> {
  if (!url || typeof window === "undefined") return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("logo"));
        el.src = objectUrl;
      });
      const nw = img.naturalWidth || 256;
      const nh = img.naturalHeight || 256;
      const isSvg = blob.type.includes("svg");
      const scale = isSvg ? 512 / Math.max(nw, nh) : Math.min(1, 512 / Math.max(nw, nh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(nw * scale));
      canvas.height = Math.max(1, Math.round(nh * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

// jsPDF's built-in fonts only cover Latin-1 / WinAnsi. Anything else would print as garbage,
// so unsupported characters become "?" and untranslatable labels fall back to English.
const SAFE = /^[\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]*$/;
function clean(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u2000-\u200B\u202F\u205F]/g, " ")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/g, "?");
}

async function exportTransactionsPdf(opts: TransactionsPdfOptions): Promise<void> {
  const { transactions, currency, startDate, endDate, typeFilter } = opts;
  const tl = (source: string) => {
    const out = opts.t(source);
    return SAFE.test(out) ? out : source;
  };
  const money = (n: number) => clean(opts.formatMoney(n.toFixed(2), currency));
  const logo = await loadLogo(opts.logoUrl);
  const S = summarize(transactions);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 0;

  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
  const stroke = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);
  const color = (c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
  const font = (style: "normal" | "bold", size: number) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
  };
  function fitText(text: string, maxW: number, size: number, min = 7) {
    let s = size;
    doc.setFontSize(s);
    while (doc.getTextWidth(text) > maxW && s > min) {
      s -= 0.5;
      doc.setFontSize(s);
    }
  }

  // ---------- brand mark ----------
  function drawTile(x: number, ty: number, size: number) {
    fill([255, 255, 255]);
    doc.roundedRect(x, ty, size, size, size * 0.18, size * 0.18, "F");
    const pad = size * 0.14;
    if (logo) {
      const box = size - pad * 2;
      const ratio = logo.width / logo.height;
      const w = ratio >= 1 ? box : box * ratio;
      const h = ratio >= 1 ? box / ratio : box;
      doc.addImage(logo.dataUrl, "PNG", x + (size - w) / 2, ty + (size - h) / 2, w, h);
      return;
    }
    // Fallback mark: three rising bars
    fill(BRAND);
    const bw = size * 0.16;
    const base = ty + size - pad;
    [0.34, 0.54, 0.74].forEach((hgt, i) => {
      const bh = size * hgt;
      doc.roundedRect(x + size * 0.2 + i * (bw + size * 0.08), base - bh, bw, bh, bw * 0.3, bw * 0.3, "F");
    });
  }

  function drawFirstHeader() {
    fill(BRAND);
    doc.rect(0, 0, PW, 38, "F");
    drawTile(M, 8, 22);
    color([255, 255, 255]);
    font("bold", 21);
    doc.text(BRAND_NAME, M + 28, 19);
    font("normal", 11);
    doc.text(tl("Transaction Report"), M + 28, 27);
    font("normal", 8.5);
    doc.text(tl("Generated"), PW - M, 17, { align: "right" });
    font("bold", 8.5);
    doc.text(
      new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
      PW - M,
      23,
      { align: "right" }
    );
  }

  function drawContinuationHeader() {
    fill(BRAND);
    doc.rect(0, 0, PW, 15, "F");
    drawTile(M, 3, 9);
    color([255, 255, 255]);
    font("bold", 11);
    doc.text(BRAND_NAME, M + 12, 9.4);
    font("normal", 9);
    doc.text(tl("Transaction Report"), PW - M, 9.4, { align: "right" });
  }

  function newPage() {
    doc.addPage();
    drawContinuationHeader();
    y = 24;
  }
  function ensure(h: number) {
    if (y + h > BOTTOM) newPage();
  }

  function sectionTitle(text: string, x = M, w = CW, right?: string) {
    fill(BRAND);
    doc.rect(x, y - 3.6, 1.2, 5, "F");
    color(INK);
    font("bold", 11);
    doc.text(text, x + 3.5, y);
    if (right) {
      color(MUTED);
      font("normal", 8);
      doc.text(right, x + w, y, { align: "right" });
    }
  }

  // ---------- header + meta ----------
  drawFirstHeader();
  y = 48;

  const typeLabel =
    typeFilter === "sale" ? tl("Sales only") : typeFilter === "expense" ? tl("Expenses only") : tl("All transactions");
  const period = `${startDate || S.firstDate || "-"}  to  ${endDate || S.lastDate || "-"}${
    !startDate && !endDate ? `  (${tl("all dates")})` : ""
  }`;
  const meta: Array<[string, string]> = [];
  if (opts.businessName) meta.push([tl("Business"), clean(opts.businessName)]);
  meta.push([tl("Period"), period], [tl("Showing"), typeLabel], [tl("Currency"), currency]);
  const metaW = CW / meta.length;
  meta.forEach(([label, value], i) => {
    const x = M + i * metaW;
    color(MUTED);
    font("normal", 7.5);
    doc.text(label, x, y);
    color(INK);
    font("bold", 9.5);
    fitText(value, metaW - 4, 9.5, 7);
    doc.text(value, x, y + 5.5);
  });
  y += 13;

  // ---------- KPI cards ----------
  const netPositive = S.net >= 0;
  const bigW = (CW - 8) / 3;
  const bigCards: Array<{ label: string; value: string; accent: RGB; tint: RGB }> = [
    { label: tl("Total sales"), value: money(S.totalSales), accent: BRAND_DARK, tint: BRAND_TINT },
    { label: tl("Total expenses"), value: money(S.totalExpenses), accent: EXPENSE, tint: EXPENSE_TINT },
    {
      label: tl("Operating result"),
      value: money(S.net),
      accent: netPositive ? BRAND_DARK : NEGATIVE,
      tint: netPositive ? BRAND_TINT : NEGATIVE_TINT,
    },
  ];
  bigCards.forEach((card, i) => {
    const x = M + i * (bigW + 4);
    fill(card.tint);
    doc.roundedRect(x, y, bigW, 24, 2.5, 2.5, "F");
    fill(card.accent);
    doc.roundedRect(x, y, 1.6, 24, 0.8, 0.8, "F");
    color(MUTED);
    font("normal", 8);
    doc.text(card.label, x + 6, y + 8);
    color(card.accent);
    font("bold", 13);
    fitText(card.value, bigW - 10, 13, 8);
    doc.text(card.value, x + 6, y + 18);
  });
  y += 28;

  const smallW = (CW - 12) / 4;
  const smallCards: Array<{ label: string; value: string; sub?: string }> = [
    {
      label: tl("Transactions"),
      value: String(S.count),
      sub: `${S.saleCount} ${tl("sales")}  •  ${S.expenseCount} ${tl("expenses")}`,
    },
    { label: tl("Average sale"), value: S.saleCount ? money(S.avgSale) : "-" },
    { label: tl("Average expense"), value: S.expenseCount ? money(S.avgExpense) : "-" },
    { label: tl("Profit margin"), value: S.margin === null ? "-" : `${S.margin.toFixed(1)}%` },
  ];
  smallCards.forEach((card, i) => {
    const x = M + i * (smallW + 4);
    stroke(LINE);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, smallW, 19, 2, 2, "S");
    color(MUTED);
    font("normal", 7.5);
    doc.text(card.label, x + 4, y + 6);
    color(INK);
    font("bold", 11);
    fitText(card.value, smallW - 8, 11, 7);
    doc.text(card.value, x + 4, y + 12.5);
    if (card.sub) {
      color(MUTED);
      font("normal", 6.5);
      doc.text(card.sub, x + 4, y + 16.6);
    }
  });
  y += 25;

  // ---------- highlights ----------
  function highlight(label: string, tx: ReportTx | null, c: RGB) {
    if (!tx) return;
    const text = `${clean(tx.description)}`;
    color(MUTED);
    font("normal", 8.5);
    doc.text(`${label}:`, M, y);
    const labelW = doc.getTextWidth(`${label}:`) + 2;
    color(INK);
    font("bold", 8.5);
    const trailing = `${money(Number(tx.amount))}  (${tx.transaction_date})`;
    const room = CW - labelW - doc.getTextWidth(trailing) - 6;
    const lines = doc.splitTextToSize(text, Math.max(room, 20)) as string[];
    doc.text(lines[0] + (lines.length > 1 ? "..." : ""), M + labelW, y);
    color(c);
    doc.text(trailing, M + CW, y, { align: "right" });
    y += 5.5;
  }
  highlight(tl("Largest sale"), S.largestSale, BRAND_DARK);
  highlight(tl("Largest expense"), S.largestExpense, EXPENSE);
  y += 5;

  // ---------- chart helpers ----------
  function axisLabels(buckets: Bucket[], L: number, R: number, baseY: number) {
    const n = buckets.length;
    const groupW = (R - L) / n;
    const maxLabels = Math.max(2, Math.floor((R - L) / 15));
    const step = Math.ceil(n / maxLabels);
    color(MUTED);
    font("normal", 6.5);
    buckets.forEach((b, i) => {
      if (i % step === 0) doc.text(b.label, L + groupW * (i + 0.5), baseY + 4.5, { align: "center" });
    });
  }

  function grid(scale: { min: number; max: number; step: number; count: number }, L: number, R: number, T: number, B: number) {
    stroke(LINE);
    doc.setLineWidth(0.2);
    color(MUTED);
    font("normal", 6.5);
    for (let i = 0; i <= scale.count; i += 1) {
      const v = scale.min + i * scale.step;
      const yy = B - ((v - scale.min) / (scale.max - scale.min)) * (B - T);
      if (v === 0 && scale.min < 0) {
        stroke([150, 165, 158]);
        doc.setLineWidth(0.35);
        doc.line(L, yy, R, yy);
        stroke(LINE);
        doc.setLineWidth(0.2);
      } else {
        doc.line(L, yy, R, yy);
      }
      doc.text(compactNumber(v), L - 2, yy + 1, { align: "right" });
    }
  }

  function barChart(x: number, top: number, w: number, h: number, buckets: Bucket[]) {
    const L = x + 15;
    const R = x + w;
    const T = top + 2;
    const B = top + h - 8;
    const maxV = Math.max(0, ...buckets.map((b) => Math.max(b.sales, b.expenses)));
    const scale = niceScale(0, maxV || 1);
    grid(scale, L, R, T, B);
    const n = buckets.length;
    const groupW = (R - L) / n;
    const barW = Math.min(groupW * 0.38, 6);
    const height = (v: number) => (v / scale.max) * (B - T);
    buckets.forEach((b, i) => {
      const cx = L + groupW * (i + 0.5);
      if (b.sales > 0) {
        fill(BRAND);
        doc.rect(cx - barW - 0.15, B - height(b.sales), barW, Math.max(height(b.sales), 0.3), "F");
      }
      if (b.expenses > 0) {
        fill(EXPENSE);
        doc.rect(cx + 0.15, B - height(b.expenses), barW, Math.max(height(b.expenses), 0.3), "F");
      }
    });
    axisLabels(buckets, L, R, B);
  }

  function lineChart(x: number, top: number, w: number, h: number, buckets: Bucket[]) {
    const L = x + 15;
    const R = x + w;
    const T = top + 4;
    const B = top + h - 8;
    const vals = buckets.map((b) => b.cumulative);
    const scale = niceScale(Math.min(0, ...vals), Math.max(0, ...vals));
    grid(scale, L, R, T, B);
    const n = buckets.length;
    const px = (i: number) => L + ((R - L) * (i + 0.5)) / n;
    const py = (v: number) => B - ((v - scale.min) / (scale.max - scale.min)) * (B - T);
    stroke(BRAND_DARK);
    doc.setLineWidth(0.7);
    for (let i = 1; i < n; i += 1) doc.line(px(i - 1), py(vals[i - 1]), px(i), py(vals[i]));
    fill(BRAND_DARK);
    vals.forEach((v, i) => doc.circle(px(i), py(v), 0.9, "F"));
    const last = vals[n - 1];
    color(last >= 0 ? BRAND_DARK : NEGATIVE);
    font("bold", 7.5);
    doc.text(compactNumber(last), px(n - 1), py(last) - 2.2, { align: "right" });
    axisLabels(buckets, L, R, B);
  }

  function categoryPanel(x: number, w: number, title: string, items: CategoryTotal[], c: RGB) {
    let yy = y;
    fill(c);
    doc.rect(x, yy - 3.6, 1.2, 5, "F");
    color(INK);
    font("bold", 10);
    doc.text(title, x + 3.5, yy);
    yy += 6;
    if (items.length === 0) {
      color(MUTED);
      font("normal", 8.5);
      doc.text("-", x, yy + 2);
      return;
    }
    items.forEach((item) => {
      const label = item.isOther ? tl("Other") : tl(item.category);
      const trailing = `${money(item.total)}  ${(item.share * 100).toFixed(0)}%`;
      color(INK);
      font("normal", 8.5);
      const room = w - doc.getTextWidth(trailing) - 4;
      let shown = clean(label);
      while (shown.length > 3 && doc.getTextWidth(shown) > room) shown = shown.slice(0, -2);
      if (shown !== clean(label)) shown = `${shown.trimEnd()}...`;
      doc.text(shown, x, yy);
      font("bold", 8);
      doc.text(trailing, x + w, yy, { align: "right" });
      fill(LINE);
      doc.roundedRect(x, yy + 1.6, w, 1.8, 0.9, 0.9, "F");
      fill(c);
      doc.roundedRect(x, yy + 1.6, Math.max(1.8, w * item.share), 1.8, 0.9, 0.9, "F");
      yy += 9;
    });
  }

  // ---------- chart 1: sales vs expenses ----------
  if (S.buckets.length > 0) {
    ensure(78);
    sectionTitle(tl("Sales vs expenses"), M, CW, tl(GRANULARITY_LABEL[S.granularity]));
    // legend
    const legendY = y + 6;
    fill(BRAND);
    doc.rect(M + 3.5, legendY - 2.4, 3, 3, "F");
    color(MUTED);
    font("normal", 8);
    doc.text(tl("Sales"), M + 8, legendY);
    fill(EXPENSE);
    doc.rect(M + 24, legendY - 2.4, 3, 3, "F");
    doc.text(tl("Expenses"), M + 28.5, legendY);
    barChart(M, y + 9, CW, 62, S.buckets);
    y += 78;
  }

  // ---------- chart 2: category breakdown ----------
  const rows = Math.max(S.salesByCategory.length, S.expensesByCategory.length, 1);
  ensure(10 + rows * 9);
  const half = (CW - 10) / 2;
  categoryPanel(M, half, tl("Sales by category"), S.salesByCategory, BRAND);
  categoryPanel(M + half + 10, half, tl("Expenses by category"), S.expensesByCategory, EXPENSE);
  y += 10 + rows * 9;

  // ---------- chart 3: cumulative net ----------
  if (S.buckets.length >= 2) {
    ensure(66);
    sectionTitle(tl("Cumulative operating result"), M, CW, tl(GRANULARITY_LABEL[S.granularity]));
    lineChart(M, y + 5, CW, 50, S.buckets);
    y += 62;
  }

  // ---------- table ----------
  const cols = {
    date: M + 3,
    type: M + 26,
    category: M + 44,
    description: M + 84,
    amountRight: M + CW - 3,
  };
  function tableHeader() {
    fill(BRAND);
    doc.roundedRect(M, y, CW, 8, 1.5, 1.5, "F");
    color([255, 255, 255]);
    font("bold", 8);
    doc.text(tl("Date"), cols.date, y + 5.3);
    doc.text(tl("Type"), cols.type, y + 5.3);
    doc.text(tl("Category"), cols.category, y + 5.3);
    doc.text(tl("Description"), cols.description, y + 5.3);
    doc.text(tl("Amount"), cols.amountRight, y + 5.3, { align: "right" });
    y += 10;
  }

  ensure(36);
  sectionTitle(tl("All transactions"), M, CW, `${S.count} ${tl("records")}`);
  y += 5;
  tableHeader();

  transactions.forEach((tx, index) => {
    font("normal", 8.5);
    const descLines = (doc.splitTextToSize(clean(tx.description), 64) as string[]).slice(0, 5);
    const catLines = (doc.splitTextToSize(clean(tl(tx.category)), 38) as string[]).slice(0, 3);
    const lineCount = Math.max(descLines.length, catLines.length, 1);
    const rowH = lineCount * 3.9 + 4.2;
    if (y + rowH > BOTTOM) {
      newPage();
      tableHeader();
    }
    if (index % 2 === 0) {
      fill(ZEBRA);
      doc.rect(M, y - 1.2, CW, rowH, "F");
    }
    const base = y + 3;
    const isSale = tx.transaction_type === "sale";
    color(MUTED);
    font("normal", 8.5);
    doc.text(tx.transaction_date, cols.date, base);
    color(isSale ? BRAND_DARK : EXPENSE);
    font("bold", 8);
    doc.text(isSale ? tl("Sale") : tl("Expense"), cols.type, base);
    color(INK);
    font("normal", 8.5);
    doc.text(catLines, cols.category, base);
    doc.text(descLines, cols.description, base);
    color(isSale ? BRAND_DARK : INK);
    font("bold", 8.5);
    doc.text(`${isSale ? "+" : "-"}${clean(opts.formatMoney(tx.amount, currency))}`, cols.amountRight, base, {
      align: "right",
    });
    y += rowH;
  });

  // totals
  ensure(24);
  stroke(LINE);
  doc.setLineWidth(0.4);
  doc.line(M, y + 1, M + CW, y + 1);
  y += 7;
  const totals: Array<[string, string, RGB]> = [
    [tl("Total sales"), money(S.totalSales), BRAND_DARK],
    [tl("Total expenses"), money(S.totalExpenses), EXPENSE],
    [tl("Operating result"), money(S.net), netPositive ? BRAND_DARK : NEGATIVE],
  ];
  totals.forEach(([label, value, c]) => {
    color(MUTED);
    font("normal", 9);
    doc.text(label, cols.description + 30, y);
    color(c);
    font("bold", 9.5);
    doc.text(value, cols.amountRight, y, { align: "right" });
    y += 5.8;
  });

  // ---------- footer on every page ----------
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    stroke(LINE);
    doc.setLineWidth(0.3);
    doc.line(M, 287, M + CW, 287);
    color(MUTED);
    font("normal", 7.5);
    doc.text(`${BRAND_NAME} - ${BRAND_TAGLINE}`, M, 292);
    doc.text(`${tl("Page")} ${i} / ${pages}`, M + CW, 292, { align: "right" });
  }

  doc.save(opts.fileName ?? `bizmate-transactions-${new Date().toISOString().slice(0, 10)}.pdf`);
}

// ─────────── Calendar date picker ───────────
/** Today's date in the *local* timezone as YYYY-MM-DD (toISOString() would give the UTC date). */
function localISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseISO(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const check = new Date(y, m, d);
  if (check.getFullYear() !== y || check.getMonth() !== m || check.getDate() !== d) return null;
  return { y, m, d };
}

function addDays(iso: string, days: number): string {
  const p = parseISO(iso) ?? parseISO(localISODate())!;
  return localISODate(new Date(p.y, p.m, p.d + days));
}

function safeLocale(locale?: string): string {
  try {
    return (locale && Intl.DateTimeFormat.supportedLocalesOf([locale])[0]) || "en";
  } catch {
    return "en";
  }
}

const POP_W = 296;
const POP_H = 356;

function computePosition(rect: DOMRect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(8, Math.min(rect.left, vw - POP_W - 8));
  const below = rect.bottom + 6;
  const above = rect.top - POP_H - 6;
  const top =
    below + POP_H > vh - 8 && above > 8
      ? above
      : Math.max(8, Math.min(below, vh - POP_H - 8));
  return { top, left };
}

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  locale?: string;
  size?: "sm" | "md";
  clearable?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
  todayLabel?: string;
  clearLabel?: string;
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn?: 0 | 1;
}

function DatePicker({
  value,
  onChange,
  ariaLabel,
  placeholder = "Select date",
  locale,
  size = "md",
  clearable = false,
  required = false,
  min,
  max,
  id,
  className = "",
  todayLabel = "Today",
  clearLabel = "Clear",
  weekStartsOn = 1,
}: DatePickerProps) {
  const loc = safeLocale(locale);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const popRef = React.useRef<HTMLDivElement | null>(null);
  const keyboardNav = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState({ top: 0, left: 0 });
  const [view, setView] = React.useState({ y: 2000, m: 0 });
  const [cursor, setCursor] = React.useState(value || localISODate());

  const today = localISODate();
  const selected = parseISO(value);

  const display = React.useMemo(() => {
    if (!selected) return "";
    return new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric" }).format(
      new Date(selected.y, selected.m, selected.d)
    );
  }, [loc, selected]);

  const openPicker = React.useCallback(() => {
    const base = parseISO(value) ?? parseISO(localISODate())!;
    setView({ y: base.y, m: base.m });
    setCursor(localISODate(new Date(base.y, base.m, base.d)));
    if (triggerRef.current) setPos(computePosition(triggerRef.current.getBoundingClientRect()));
    setOpen(true);
  }, [value]);

  const closePicker = React.useCallback((restoreFocus = true) => {
    setOpen(false);
    keyboardNav.current = false;
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Close on outside click / Escape; keep the popover glued to the trigger on scroll + resize.
  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (popRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      closePicker(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        closePicker();
      }
    }
    function reposition() {
      if (triggerRef.current) setPos(computePosition(triggerRef.current.getBoundingClientRect()));
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, closePicker]);

  // Move focus into the grid when it opens, and follow the cursor on arrow-key navigation.
  React.useEffect(() => {
    if (!open) return;
    const el = popRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${cursor}"]`);
    if (el && (keyboardNav.current || el !== document.activeElement)) el.focus({ preventScroll: true });
  }, [open, cursor, view]);

  function select(iso: string) {
    onChange(iso);
    closePicker();
  }

  function isDisabled(iso: string) {
    return Boolean((min && iso < min) || (max && iso > max));
  }

  function moveCursor(next: string) {
    const p = parseISO(next);
    if (!p) return;
    keyboardNav.current = true;
    setCursor(next);
    setView({ y: p.y, m: p.m });
  }

  function onGridKeyDown(event: React.KeyboardEvent) {
    const map: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => {
        const p = parseISO(cursor)!;
        return localISODate(new Date(p.y, p.m - 1, Math.min(p.d, 28)));
      },
      PageDown: () => {
        const p = parseISO(cursor)!;
        return localISODate(new Date(p.y, p.m + 1, Math.min(p.d, 28)));
      },
    };
    const handler = map[event.key];
    if (!handler) return;
    event.preventDefault();
    moveCursor(handler());
  }

  function shiftMonth(delta: number) {
    setView((prev) => {
      const next = new Date(prev.y, prev.m + delta, 1);
      return { y: next.getFullYear(), m: next.getMonth() };
    });
  }

  const monthLabel = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric" }).format(
    new Date(view.y, view.m, 1)
  );
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(loc, { weekday: "short" }).format(new Date(2024, 0, 7 + ((i + weekStartsOn) % 7)))
  );
  const lead = (new Date(view.y, view.m, 1).getDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();

  const triggerSize =
    size === "sm" ? "h-10 w-full rounded-lg px-2.5 text-xs sm:h-9 sm:w-auto" : "h-11 w-full rounded-xl px-4 text-sm";
  const navBtn =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

  return (
    <div className={`relative w-full ${size === "sm" ? "sm:inline-block sm:w-auto" : ""} ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? closePicker(false) : openPicker())}
        className={`inline-flex items-center gap-2 border border-input bg-card text-left transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 ${triggerSize} ${
          size === "md" ? "justify-between" : ""
        }`}
      >
        <span className={`flex min-w-0 items-center gap-2 ${display ? "text-foreground" : "text-muted-foreground"}`}>
          <CalendarDays className={`${size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 text-brand`} />
          <span className="truncate">{display || placeholder}</span>
        </span>
      </button>
      {/* Keeps native form validation working for required dates */}
      {required ? (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          readOnly
          value={value}
          onChange={() => undefined}
          onFocus={() => triggerRef.current?.focus()}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      ) : null}

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popRef}
              role="dialog"
              aria-label={ariaLabel}
              style={{ top: pos.top, left: pos.left, width: POP_W }}
              className="fixed z-[100] rounded-2xl border border-border bg-card p-3 text-foreground shadow-[0_16px_40px_-16px_rgba(27,29,18,0.45)]"
            >
              <div className="mb-2 flex items-center justify-between gap-1">
                <div className="flex items-center">
                  <button type="button" aria-label="Previous year" onClick={() => shiftMonth(-12)} className={navBtn}>
                    <ChevronsLeft className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className={navBtn}>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
                <div className="px-1 text-center text-sm font-semibold capitalize" aria-live="polite">
                  {monthLabel}
                </div>
                <div className="flex items-center">
                  <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className={navBtn}>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Next year" onClick={() => shiftMonth(12)} className={navBtn}>
                    <ChevronsRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 pb-1 text-center text-[10px] font-semibold text-muted-foreground">
                {weekdays.map((label, i) => (
                  <span key={i} className="truncate">
                    {label}
                  </span>
                ))}
              </div>

              <div role="grid" onKeyDown={onGridKeyDown} className="grid grid-cols-7 gap-y-0.5">
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`b${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1;
                  const iso = localISODate(new Date(view.y, view.m, day));
                  const isSelected = iso === value;
                  const isToday = iso === today;
                  const disabled = isDisabled(iso);
                  return (
                    <button
                      key={iso}
                      type="button"
                      data-iso={iso}
                      disabled={disabled}
                      tabIndex={iso === cursor ? 0 : -1}
                      aria-label={new Intl.DateTimeFormat(loc, { dateStyle: "full" }).format(
                        new Date(view.y, view.m, day)
                      )}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => select(iso)}
                      className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-30 ${
                        isSelected
                          ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                          : isToday
                            ? "border border-primary/50 font-semibold text-brand hover:bg-accent"
                            : "text-foreground hover:bg-accent"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                <button
                  type="button"
                  disabled={isDisabled(today)}
                  onClick={() => select(today)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-accent disabled:opacity-40"
                >
                  {todayLabel}
                </button>
                {clearable && value ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      closePicker();
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    {clearLabel}
                  </button>
                ) : null}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

// ─────────── Export dropdown ───────────
/**
 * Export dropdown. The wrapper owns both the trigger and the menu, so the outside-click
 * handler no longer closes the menu on the same click that toggles it (the old bug), and
 * the menu is anchored to the button instead of the page.
 */
function ExportMenu({
  disabled,
  busy,
  onCsv,
  onPdf,
  t,
}: {
  disabled?: boolean;
  busy?: boolean;
  onCsv: () => void;
  onPdf: () => void;
  t: Translate;
}) {
  const [open, setOpen] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function onMenuKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? index + 1 : index - 1;
    items[(next + items.length) % items.length]?.focus();
  }

  const item =
    "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none";
  const tile = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand";

  return (
    <div ref={wrapRef} className="relative block w-full sm:inline-block sm:w-auto">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || busy}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:w-auto"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {t("Export")}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-40 mt-2 w-60 max-w-[calc(100vw-2rem)] sm:left-0 sm:right-auto rounded-xl border border-border bg-card p-1.5 text-foreground shadow-[0_16px_40px_-16px_rgba(27,29,18,0.45)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onCsv();
            }}
            className={item}
          >
            <span className={tile}>
              <Table2 className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold">{t("Export CSV")}</span>
              <span className="block text-[11px] text-muted-foreground">{t("Spreadsheet data")}</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onPdf();
            }}
            className={item}
          >
            <span className={tile}>
              <FileText className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold">{t("Export PDF")}</span>
              <span className="block text-[11px] text-muted-foreground">{t("Report with charts")}</span>
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

// ─────────── Add / edit transaction modal ───────────
interface TransactionFormState {
  transaction_type: "sale" | "expense";
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}


const FIELD =
  "h-11 w-full rounded-xl border border-input bg-card px-4 text-base text-foreground outline-none transition-[border-color,box-shadow] sm:text-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function TransactionModal({
  open,
  editing,
  form,
  onChange,
  saleCategories,
  expenseCategories,
  currency,
  submitting,
  error,
  onSubmit,
  onClose,
  t,
  locale,
}: {
  open: boolean;
  editing: boolean;
  form: TransactionFormState;
  onChange: (next: TransactionFormState) => void;
  saleCategories: readonly string[];
  expenseCategories: readonly string[];
  currency: string;
  submitting: boolean;
  error: string | null;
  onSubmit: () => void;
  onClose: () => void;
  t: Translate;
  locale?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const amountRef = React.useRef<HTMLInputElement | null>(null);
  const titleId = React.useId();
  const isSale = form.transaction_type === "sale";
  const categories = isSale ? saleCategories : expenseCategories;

  // Lock page scroll, focus the amount, and put focus back where it was on close.
  React.useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => amountRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && !submitting) {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !panelRef.current) return;
    const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function setType(next: "sale" | "expense") {
    if (next === form.transaction_type) return;
    onChange({
      ...form,
      transaction_type: next,
      category: (next === "sale" ? saleCategories : expenseCategories)[0],
    });
  }

  if (!open || typeof document === "undefined") return null;

  const title = editing
    ? t("Edit Transaction")
    : isSale
      ? t("Add Sale")
      : t("Add Expense");

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" onKeyDown={onKeyDown}>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card text-foreground shadow-2xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-bold">
              {title}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("All amounts are recorded in {currency}.", { currency })}
            </p>
          </div>
          <button
            type="button"
            aria-label={t("Cancel")}
            disabled={submitting}
            onClick={onClose}
            className="-mr-1.5 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold">{t("Type")}</span>
              <div role="radiogroup" aria-label={t("Type")} className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {(["sale", "expense"] as const).map((type) => {
                  const active = form.transaction_type === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setType(type)}
                      className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                        active
                          ? type === "sale"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-foreground text-background shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {type === "sale" ? t("Sale") : t("Expense")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs font-semibold">
                {t("Amount ({currency})", { currency })}
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    {currency}
                  </span>
                  <input
                    ref={amountRef}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={form.amount}
                    onChange={(event) => onChange({ ...form, amount: event.target.value })}
                    className={`${FIELD} pl-14 font-normal`}
                    style={{ paddingLeft: `${Math.max(3.5, currency.length * 0.7 + 2)}rem` }}
                  />
                </div>
              </label>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold">{t("Date")}</span>
                <DatePicker
                  required
                  value={form.transaction_date}
                  onChange={(value) => onChange({ ...form, transaction_date: value })}
                  ariaLabel={t("Date")}
                  placeholder={t("Select date")}
                  locale={locale}
                  todayLabel={t("Today")}
                />
              </div>
            </div>

            <label className="block space-y-1.5 text-xs font-semibold">
              {t("Category")}
              <select
                value={form.category}
                onChange={(event) => onChange({ ...form, category: event.target.value })}
                className={`${FIELD} font-normal`}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {t(category)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-xs font-semibold">
              {t("Description")}
              <input
                type="text"
                required
                value={form.description}
                onChange={(event) => onChange({ ...form, description: event.target.value })}
                placeholder={t("e.g., Morning retail grocery sales")}
                className={`${FIELD} font-normal`}
              />
            </label>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive"
              >
                {error}
              </div>
            ) : null}
          </div>

          <div className="flex gap-2 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl sm:h-10 border border-input px-4 text-xs font-semibold transition-colors hover:bg-muted disabled:opacity-50 sm:flex-none"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl sm:h-10 bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:flex-none"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {submitting ? t("Saving...") : editing ? t("Update transaction") : t("Save transaction")}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// ─────────── Screen ───────────
interface FormState {
  transaction_type: TransactionType;
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}

function defaultFormState(today: string): FormState {
  return {
    transaction_type: "sale",
    amount: "",
    category: SALE_CATEGORIES[0],
    transaction_date: today,
    description: "",
  };
}

export function TransactionsClient({
  businessId,
  currency,
  logoUrl = "/logo.png",
}: {
  businessId: string;
  currency: string;
  /** Brand logo used in the PDF export (falls back to a drawn mark if it can't load). */
  logoUrl?: string;
}) {
  const { t, language } = useT();
  const [today] = React.useState(() => localISODate());
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [receiptDocByTx, setReceiptDocByTx] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = React.useState<TransactionType | "">("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [filterPopoverOpen, setFilterPopoverOpen] = React.useState(false);

  // Create / Edit form
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>(() => defaultFormState(today));
  const [submitting, setSubmitting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [exportingPdf, setExportingPdf] = React.useState(false);
  const importInputRef = React.useRef<HTMLInputElement | null>(null);

  const getToken = React.useCallback(async (): Promise<string> => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error(t("Your session expired. Please sign in again."));
    }
    return session.access_token;
  }, [t]);

  const loadTransactions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const [rows, docs] = await Promise.all([
        listTransactions(businessId, token, {
          transaction_type: typeFilter,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        }),
        listDocuments(businessId, token).catch(() => []),
      ]);
      const docMap: Record<string, string> = {};
      for (const doc of docs) {
        if (doc.transaction_id) {
          docMap[doc.transaction_id] = doc.id;
        }
      }
      setTransactions(rows);
      setReceiptDocByTx(docMap);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Failed to load transactions.")
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, endDate, getToken, startDate, t, typeFilter]);

  React.useEffect(() => {
    let active = true;

    async function fetchFiltered() {
      try {
        const token = await getToken();
        const [rows, docs] = await Promise.all([
          listTransactions(businessId, token, {
            transaction_type: typeFilter,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
          }),
          listDocuments(businessId, token).catch(() => []),
        ]);
        if (active) {
          const docMap: Record<string, string> = {};
          for (const doc of docs) {
            if (doc.transaction_id) {
              docMap[doc.transaction_id] = doc.id;
            }
          }
          setTransactions(rows);
          setReceiptDocByTx(docMap);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : t("Failed to load transactions.")
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchFiltered();
    return () => {
      active = false;
    };
  }, [businessId, endDate, getToken, language, startDate, t, typeFilter]);

  async function handleViewReceipt(docId: string) {
    setError(null);
    try {
      const token = await getToken();
      const res = await getDocumentSignedUrl(businessId, token, docId);
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Unable to open linked receipt.")
      );
    }
  }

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

  function openEditForm(tx: Transaction) {
    setEditingId(tx.id);
    setForm({
      transaction_type: tx.transaction_type,
      amount: tx.amount,
      category: tx.category,
      transaction_date: tx.transaction_date,
      description: tx.description,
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
    setFormError(null);
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const token = await getToken();
      if (editingId) {
        await updateTransaction(editingId, token, {
          transaction_type: form.transaction_type,
          amount: form.amount.trim(),
          category: form.category,
          transaction_date: form.transaction_date,
          description: form.description.trim(),
        });
        setSuccess(t("Transaction updated."));
      } else {
        await createTransaction(businessId, token, {
          transaction_type: form.transaction_type,
          amount: form.amount.trim(),
          category: form.category,
          transaction_date: form.transaction_date,
          description: form.description.trim(),
        });
        setSuccess(t("Transaction saved."));
      }
      closeForm();
      await loadTransactions();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("Unable to save transaction.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(txId: string) {
    setError(null);
    setSuccess(null);
    setDeletingId(txId);
    try {
      const token = await getToken();
      await deleteTransaction(txId, token);
      setSuccess(t("Transaction deleted."));
      await loadTransactions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Unable to delete transaction.")
      );
    } finally {
      setDeletingId(null);
    }
  }

  function parseCsvLine(line: string): string[] {
    const values: string[] = [];
    let current = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === "," && !quoted) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    return values;
  }

  function escapeCsv(value: string): string {
    return `"${value.replaceAll('"', '""')}"`;
  }

  async function handleImportCsv(file: File | null) {
    if (!file) return;
    setError(null);
    setSuccess(null);
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
      if (lines.length < 2) throw new Error(t("The CSV file does not contain any transaction rows."));
      const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase().replace(/[^a-z]/g, ""));
      const findHeader = (aliases: string[]) => headers.findIndex((header) => aliases.includes(header));
      const dateIndex = findHeader(["date", "transactiondate"]);
      const typeIndex = findHeader(["type", "transactiontype"]);
      const categoryIndex = findHeader(["category"]);
      const descriptionIndex = findHeader(["description", "details"]);
      const amountIndex = findHeader(["amount", "total"]);
      if (dateIndex < 0 || typeIndex < 0 || categoryIndex < 0 || descriptionIndex < 0 || amountIndex < 0) {
        throw new Error(t("CSV headers must include Date, Type, Category, Description, and Amount."));
      }
      const token = await getToken();
      let imported = 0;
      for (const line of lines.slice(1)) {
        const values = parseCsvLine(line);
        const rawType = values[typeIndex]?.trim().toLowerCase() ?? "";
        const transactionType: TransactionType | null = rawType.startsWith("sale") ? "sale" : rawType.startsWith("expense") ? "expense" : null;
        const amount = values[amountIndex]?.replace(/,/g, "").trim();
        const transactionDate = values[dateIndex]?.trim();
        const description = values[descriptionIndex]?.trim();
        const category = values[categoryIndex]?.trim();
        if (!transactionType || !amount || !transactionDate || !description || !category || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) continue;
        await createTransaction(businessId, token, {
          transaction_type: transactionType,
          amount,
          category,
          transaction_date: transactionDate,
          description,
        });
        imported += 1;
      }
      if (imported === 0) throw new Error(t("No valid transaction rows were found in the CSV file."));
      setSuccess(t("Imported {count} transactions.", { count: imported }));
      await loadTransactions();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to import CSV."));
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }

  function handleExportCsv() {
    const header = [t("Date"), t("Type"), t("Category"), t("Description"), t("Amount"), t("Currency")].map(escapeCsv).join(",");
    const body = transactions.map((tx) => [tx.transaction_date, tx.transaction_type, tx.category, tx.description, tx.amount, currency].map(escapeCsv).join(","));
    const blob = new Blob([[header, ...body].join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bizmate-transactions-${today}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportPdf() {
    setError(null);
    setExportingPdf(true);
    try {
      await exportTransactionsPdf({
        transactions,
        currency,
        formatMoney,
        t,
        startDate,
        endDate,
        typeFilter,
        logoUrl,
        fileName: `bizmate-transactions-${today}.pdf`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to export PDF."));
    } finally {
      setExportingPdf(false);
    }
  }

  const totals = React.useMemo(() => {
    let sales = 0;
    let expenses = 0;
    for (const tx of transactions) {
      const n = Number(tx.amount) || 0;
      if (tx.transaction_type === "sale") sales += n;
      else expenses += n;
    }
    return { sales, expenses, net: sales - expenses };
  }, [transactions]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Button size="sm" className="w-full sm:w-auto" onClick={() => openNewForm("sale")}>
            <Plus className="h-4 w-4" />
            {t("Add Sale")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => openNewForm("expense")}
          >
            <Plus className="h-4 w-4" />
            {t("Add Expense")}
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept="text/csv,.csv"
            className="hidden"
            onChange={(e) => void handleImportCsv(e.target.files?.[0] ?? null)}
          />
          <Button
            size="sm"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={importing}
            onClick={() => importInputRef.current?.click()}
          >
            {importing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {importing ? t("Importing...") : t("Import CSV")}
          </Button>
          <ExportMenu
            t={t}
            disabled={transactions.length === 0}
            busy={exportingPdf}
            onCsv={handleExportCsv}
            onPdf={() => void handleExportPdf()}
          />
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>{t("Filter:")}</span>
          </div>
          <select
            aria-label={t("Filter by transaction type")}
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as TransactionType | "")
            }
            className="h-9 w-auto rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
          >
            <option value="">{t("All types")}</option>
            <option value="sale">{t("Sales")}</option>
            <option value="expense">{t("Expenses")}</option>
          </select>
          <DatePicker
            size="sm"
            clearable
            ariaLabel={t("Start date")}
            placeholder={t("Start date")}
            value={startDate}
            onChange={setStartDate}
            max={endDate || undefined}
            locale={language}
            todayLabel={t("Today")}
            clearLabel={t("Clear")}
          />
          <DatePicker
            size="sm"
            clearable
            ariaLabel={t("End date")}
            placeholder={t("End date")}
            value={endDate}
            onChange={setEndDate}
            min={startDate || undefined}
            locale={language}
            todayLabel={t("Today")}
            clearLabel={t("Clear")}
          />
          {typeFilter || startDate || endDate ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={() => {
                setTypeFilter("");
                setStartDate("");
                setEndDate("");
              }}
            >
              {t("Clear")}
            </Button>
          ) : null}
        </div>
      </div>

      {!loading && transactions.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: t("Sales"), value: totals.sales, tone: "text-brand" },
            { label: t("Expenses"), value: totals.expenses, tone: "text-foreground" },
            { label: t("Net"), value: totals.net, tone: totals.net >= 0 ? "text-brand" : "text-destructive" },
          ].map((item) => (
            <div key={item.label} className="min-w-0 rounded-xl border border-border bg-card px-3 py-2.5 sm:px-4 sm:py-3">
              <p className="text-[11px] text-muted-foreground sm:text-xs">{item.label}</p>
              <p
                className={`mt-0.5 truncate font-mono text-sm font-bold sm:text-base ${item.tone}`}
                title={formatMoney(item.value.toFixed(2), currency)}
              >
                {formatMoney(item.value.toFixed(2), currency)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {success ? <SuccessBanner message={success} /> : null}
      {error ? (
        <ErrorState message={error} onRetry={() => void loadTransactions()} />
      ) : null}

      <TransactionModal
        open={showForm}
        editing={editingId !== null}
        form={form}
        onChange={setForm}
        saleCategories={SALE_CATEGORIES}
        expenseCategories={EXPENSE_CATEGORIES}
        currency={currency}
        submitting={submitting}
        error={formError}
        onSubmit={() => void handleSubmit()}
        onClose={closeForm}
        t={t}
        locale={language}
      />

      <Card>
        <CardHeader className="relative flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>{t("Ledger Records")}</CardTitle>
            <CardDescription>
              {t("{count} confirmed record{plural}", {
                count: transactions.length,
                plural: transactions.length === 1 ? "" : "s",
              })}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 w-9 shrink-0 p-0 xl:hidden"
            aria-label={t("Filter:")}
            aria-expanded={filterPopoverOpen}
            aria-controls="transaction-filter-popover"
            onClick={() => setFilterPopoverOpen((open) => !open)}
          >
            <Filter className="h-4 w-4" />
          </Button>
          {filterPopoverOpen ? (
            <div
              id="transaction-filter-popover"
              role="dialog"
              aria-label={t("Filter:")}
              className="absolute right-4 top-full z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-border bg-card p-4 shadow-xl xl:hidden"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{t("Filter:")}</p>
                <button
                  type="button"
                  aria-label={t("Close")}
                  onClick={() => setFilterPopoverOpen(false)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <label className="block space-y-1.5 text-xs font-medium">
                <span>{t("Filter by transaction type")}</span>
                <select
                  aria-label={t("Filter by transaction type")}
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value as TransactionType | "")}
                  className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
                >
                  <option value="">{t("All types")}</option>
                  <option value="sale">{t("Sales")}</option>
                  <option value="expense">{t("Expenses")}</option>
                </select>
              </label>
              <div className="space-y-2">
                <DatePicker
                  size="sm"
                  clearable
                  ariaLabel={t("Start date")}
                  placeholder={t("Start date")}
                  value={startDate}
                  onChange={setStartDate}
                  max={endDate || undefined}
                  locale={language}
                  todayLabel={t("Today")}
                  clearLabel={t("Clear")}
                  className="w-full"
                />
                <DatePicker
                  size="sm"
                  clearable
                  ariaLabel={t("End date")}
                  placeholder={t("End date")}
                  value={endDate}
                  onChange={setEndDate}
                  min={startDate || undefined}
                  locale={language}
                  todayLabel={t("Today")}
                  clearLabel={t("Clear")}
                  className="w-full"
                />
              </div>
              {typeFilter || startDate || endDate ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setTypeFilter("");
                    setStartDate("");
                    setEndDate("");
                  }}
                >
                  {t("Clear")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingState message={t("Loading confirmed transactions...")} />
          ) : transactions.length === 0 ? (
            <EmptyState
              title={t("No matching transactions found")}
              description={t("Add a sale or expense above, or clear active date/type filters.")}
              action={
                <Button size="sm" onClick={() => openNewForm("sale")}>
                  <Plus className="h-4 w-4" />
                  {t("Record your first sale")}
                </Button>
              }
            />
          ) : (
            <>
              <ul className="divide-y divide-border md:hidden">
                {transactions.map((tx) => {
                  const isSale = tx.transaction_type === "sale";
                  const actionBtn = "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold hover:bg-muted disabled:opacity-50";
                  return (
                    <li key={tx.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium text-foreground">{tx.description}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {tx.transaction_date} <span aria-hidden="true">•</span> {t(tx.category)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={`font-mono text-sm font-semibold ${isSale ? "text-brand" : "text-foreground"}`}>
                            {isSale ? "+" : "-"}
                            {formatMoney(tx.amount, currency)}
                          </p>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSale ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                            }`}
                          >
                            {t(isSale ? "Sale" : "Expense")}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center justify-end gap-1">
                        {receiptDocByTx[tx.id] ? (
                          <button type="button" onClick={() => void handleViewReceipt(receiptDocByTx[tx.id])} className={`${actionBtn} text-brand`}>
                            <FileText className="h-4 w-4" /> {t("Receipt")}
                          </button>
                        ) : null}
                        <button type="button" onClick={() => openEditForm(tx)} className={`${actionBtn} text-muted-foreground`}>
                          <Pencil className="h-4 w-4" /> {t("Edit")}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === tx.id}
                          onClick={() => void handleDelete(tx.id)}
                          className={`${actionBtn} text-destructive`}
                        >
                          {deletingId === tx.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {t("Delete")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4 font-medium">{t("Date")}</th>
                    <th className="py-3 pr-4 font-medium">{t("Type")}</th>
                    <th className="py-3 pr-4 font-medium">{t("Category")}</th>
                    <th className="py-3 pr-4 font-medium">{t("Description")}</th>
                    <th className="py-3 pr-4 text-right font-medium">{t("Amount")}</th>
                    <th className="py-3 text-right font-medium">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-muted/70">
                      <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">
                        {tx.transaction_date}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            tx.transaction_type === "sale" ? "default" : "neutral"
                          }
                        >
                          {t(tx.transaction_type === "sale" ? "Sale" : "Expense")}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-foreground/85">
                        {t(tx.category)}
                      </td>
                      <td className="py-3 pr-4 text-foreground">
                        {tx.description}
                      </td>
                      <td
                        className={`py-3 pr-4 text-right font-mono font-medium whitespace-nowrap ${
                          tx.transaction_type === "sale"
                            ? "text-brand"
                            : "text-foreground"
                        }`}
                      >
                        {tx.transaction_type === "sale" ? "+" : "-"}
                        {formatMoney(tx.amount, currency)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {receiptDocByTx[tx.id] ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t("View linked receipt")}
                              title={t("View linked receipt")}
                              onClick={() =>
                                void handleViewReceipt(receiptDocByTx[tx.id])
                              }
                            >
                              <FileText className="h-4 w-4 text-brand" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Edit transaction")}
                            onClick={() => openEditForm(tx)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Delete transaction")}
                            disabled={deletingId === tx.id}
                            onClick={() => void handleDelete(tx.id)}
                          >
                            {deletingId === tx.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4 text-destructive" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}