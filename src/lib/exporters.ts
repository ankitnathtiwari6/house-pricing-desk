"use client";
import { FLOOR_LABELS, GROUPS, PACKAGES, STAMP_DUTY, type SlabTable } from "./pricing";
import { inr, lakh, num, qtyFmt, rs, rsLakh, dayFmt } from "./format";

const rateNum = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
import type { AppState } from "./store";
import { quoteChanges } from "./changes";
import { structureLine } from "./structure";
import type { QuoteResult } from "./useQuote";
import type { Catalogue, Company } from "./types";

export function optionLabel(cat: Catalogue, itemId: string, optionId: string) {
  return cat[itemId]?.options.find((o) => o.id === optionId)?.label ?? optionId;
}

function floorsLabel(n: number) {
  return FLOOR_LABELS[n - 1] ?? `${n} floors`;
}

const signed = (v: number) => (Math.round(v) === 0 ? "±0" : (v > 0 ? "+" : "-") + "Rs " + num(Math.abs(v)));

/* ---------------- WhatsApp summary ---------------- */
export function summaryText(s: AppState, r: QuoteResult): string {
  const { inputs, client } = s.draft;
  const b = inputs.building;
  const brand = (id: string) => {
    const l = r.main.lines.find((x) => x.itemId === id);
    return l ? optionLabel(s.catalogue, id, l.optionId) : null;
  };
  const brands = [
    ["Cement", brand("cement")],
    ["Steel", brand("steel")],
    ["Floor tiles", brand("floortile")],
    ["WC", brand("wc")],
    ["Paint", brand("paintint")],
    ["Windows", brand("window")],
  ].filter((x) => x[1]);
  const L: string[] = [];
  L.push(`*${s.company.name || "House construction quote"}*`);
  if (client.name) L.push(`Quote for ${client.name}${client.address ? ", " + client.address : ""}`);
  L.push(
    `${floorsLabel(b.floors)}, plinth ${num(b.plinth)} sq ft, built-up ${num(r.main.bua)} sq ft · ${PACKAGES[inputs.pkg]} package`,
  );
  L.push(`${b.beds} bedrooms, ${b.toilets} toilets, ${b.kitchens} kitchen${b.kitchens === 1 ? "" : "s"}, ${b.height > 0 ? b.height : 10} ft ceiling`);
  L.push(structureLine(b.floors, b.structure, b.foundation));
  const ch = quoteChanges(inputs, s.catalogue, s.model);
  if (ch.changes.length) {
    L.push("");
    L.push(`Standard ${ch.pkgName}: ${inr(ch.base)}/sq ft. Changes for you:`);
    for (const c of ch.changes) L.push(`• ${c.label}: ${c.from} → ${c.to} (${signed(c.delta).replace("Rs ", "₹")}/sq ft)`);
  }
  L.push("");
  L.push(`*Rate: ${inr(r.withF.perSqft)}/sq ft* roof to roof, with foundation, incl. GST`);
  L.push(`Without foundation: ${inr(r.withoutF.perSqft)}/sq ft`);
  L.push(`Roof-to-roof total (${b.foundation ? "with" : "without"} foundation): ${lakh(r.main.total)}`);
  L.push(`Time on site: about ${r.main.months} months`);
  if (r.out.total > 0) L.push(`Outside works: ${inr(r.out.total)}`);
  if (r.out.approvals > 0) L.push(`Map approval fees: ${inr(r.out.approvals)}`);
  if (r.out.registration > 0) L.push(`Stamp duty + registration: ${inr(r.out.registration)}`);
  L.push(`*Total: ${lakh(r.grand)}*`);
  if (brands.length) {
    L.push("");
    L.push("Brands:");
    for (const [k, v] of brands) L.push(`• ${k}: ${v}`);
  }
  L.push("");
  L.push("Indicative price, valid 30 days. Steel / cement escalation clause applies if prices move more than 5%.");
  if (s.company.phone) L.push(`Call ${s.company.phone}`);
  return L.join("\n");
}

/* ---------------- CSV ---------------- */
const csvCell = (v: string | number) => {
  const t = String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function boqCsv(s: AppState, r: QuoteResult): string {
  const rows: (string | number)[][] = [["Group", "Item", "Brand / spec", "Qty", "Unit", "Rate (Rs)", "Amount (Rs)"]];
  const m = r.main;
  for (const g of GROUPS) {
    const ls = m.lines.filter((l) => l.group === g);
    for (const l of ls)
      rows.push([g, s.catalogue[l.itemId]?.name ?? l.itemId, optionLabel(s.catalogue, l.itemId, l.optionId), +l.qty.toFixed(2), l.unit, l.rate, Math.round(l.amount)]);
  }
  rows.push([]);
  const sum: [string, number][] = [
    ["Direct cost", m.direct],
    ["Supervision", m.supervision],
    ["Site overheads", m.overheads],
    ["Design", m.design],
    ["Contingency", m.contingency],
    ["Margin", m.margin],
    ["GST", m.gst],
    ["Roof-to-roof total", m.total],
  ];
  for (const [k, v] of sum) rows.push(["", k, "", "", "", "", Math.round(v)]);
  rows.push(["", "Built-up area (sq ft)", "", "", "", "", Math.round(m.bua)]);
  rows.push(["", "Rate per sq ft", "", "", "", "", Math.round(m.perSqft)]);
  if (r.out.lines.length) {
    rows.push([]);
    for (const l of r.out.lines)
      rows.push(["Outside", l.label, optionLabel(s.catalogue, l.itemId, l.optionId), +l.qty.toFixed(2), l.unit, l.rate, Math.round(l.amount)]);
    rows.push(["", "Outside works incl. contingency, margin, GST", "", "", "", "", Math.round(r.out.total)]);
  }
  if (r.out.approvals) rows.push(["", "Map approval fees", "", "", "", "", Math.round(r.out.approvals)]);
  if (r.out.registration) rows.push(["", "Stamp duty + registration", "", "", "", "", Math.round(r.out.registration)]);
  rows.push(["", "Grand total for client", "", "", "", "", Math.round(r.grand)]);
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function download(filename: string, content: string | Blob, type = "text/plain") {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileSafe = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "quote";

/* ---------------- PDF ---------------- */
const BRICK: [number, number, number] = [178, 58, 31];
const STEEL: [number, number, number] = [31, 78, 99];

/**
 * The built-in PDF fonts only cover Windows-1252. Characters outside it (′ ″ ₹ ≤ …)
 * make jsPDF garble the whole line, so swap them for plain equivalents.
 */
const CP1252_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
export function pdfText(t: string): string {
  return t
    // Local names in Hindi script, e.g. "Coarse sand (मौरंग)": PDF fonts cannot draw them, so leave them out.
    .replace(/\s*\([^()]*[\u0900-\u097F][^()]*\)/g, "")
    .replace(/[\u0900-\u097F]+/g, "")
    .replace(/′/g, "'")
    .replace(/″/g, '"')
    .replace(/₹\s?/g, "Rs ")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/→/g, "->")
    .replace(/[^\u0000-\u00ff]/g, (c) => (CP1252_EXTRA.includes(c) ? c : "?"));
}

async function newDoc() {
  const [{ jsPDF }, autoTableMod] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const clean = (t: unknown): unknown => (typeof t === "string" ? pdfText(t) : Array.isArray(t) ? t.map(clean) : t);
  const text = doc.text.bind(doc);
  doc.text = ((t: string | string[], ...rest: unknown[]) => (text as (...a: unknown[]) => typeof doc)(clean(t), ...rest)) as typeof doc.text;
  const split = doc.splitTextToSize.bind(doc);
  doc.splitTextToSize = ((t: string, ...rest: unknown[]) => (split as (...a: unknown[]) => string[])(clean(t), ...rest)) as typeof doc.splitTextToSize;
  type Opts = Parameters<typeof autoTableMod.default>[1];
  const autoTable = (d: typeof doc, opts: Opts) => {
    const user = opts.didParseCell;
    autoTableMod.default(d, {
      ...opts,
      didParseCell: (h) => {
        h.cell.text = h.cell.text.map(pdfText);
        user?.(h);
      },
    });
  };
  return { doc, autoTable };
}

type Doc = Awaited<ReturnType<typeof newDoc>>["doc"];

function imageFormat(dataUrl: string) {
  const m = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl);
  return m ? (m[1].toLowerCase().startsWith("jp") ? "JPEG" : m[1].toUpperCase()) : "PNG";
}

/** Letterhead: brick band, logo, company details. Returns the y where content starts. */
function letterhead(doc: Doc, c: Company, title: string): number {
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(...BRICK);
  doc.rect(0, 0, W, 28, "F");
  let x = 12;
  if (c.logo) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(12, 5, 18, 18, 2, 2, "F");
      doc.addImage(c.logo, imageFormat(c.logo), 13, 6, 16, 16);
      x = 34;
    } catch {
      /* bad image: skip */
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(c.name || "House construction", x, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const bits = [c.address, c.phone && "Ph " + c.phone, c.gstin && "GSTIN " + c.gstin].filter(Boolean).join("  |  ");
  if (bits) doc.text(doc.splitTextToSize(bits, W - x - 60), x, 19);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(title, W - 12, 13, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(dayFmt(new Date().toISOString()), W - 12, 19, { align: "right" });
  doc.setTextColor(20, 20, 20);
  return 36;
}

function footer(doc: Doc, text: string) {
  const n = doc.getNumberOfPages();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.text(doc.splitTextToSize(text, W - 40), 12, H - 10);
    doc.text(`Page ${i} of ${n}`, W - 12, H - 10, { align: "right" });
  }
}

const lastY = (doc: Doc) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

export async function quotePdf(s: AppState, r: QuoteResult) {
  const { doc, autoTable } = await newDoc();
  const W = doc.internal.pageSize.getWidth();
  const { inputs, client } = s.draft;
  const b = inputs.building;
  const m = r.main;
  let y = letterhead(doc, s.company, "Construction quote");

  // Client + building
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Client", 12, y);
  doc.text("House", W / 2, y);
  doc.setFont("helvetica", "normal");
  const cl = [client.name || "-", client.phone, client.address].filter(Boolean) as string[];
  doc.text(doc.splitTextToSize(cl.join("\n"), W / 2 - 20), 12, y + 5);
  const hs = [
    `${floorsLabel(b.floors)}, plinth ${num(b.plinth)} sq ft per floor${b.stairRoom ? " + stair room" : ""}`,
    `Built-up area ${num(m.bua)} sq ft`,
    `${b.beds} bedrooms, ${b.toilets} toilets, ${b.kitchens} kitchen(s)`,
    `${PACKAGES[inputs.pkg]} package${Object.keys(inputs.overrides).length ? " with changes" : ""}`,
    b.foundation ? `Foundation included, depth ${b.depth} ft` : "Foundation not included",
    `Ceiling height ${b.height > 0 ? b.height : 10} ft`,
  ];
  doc.text(hs, W / 2, y + 5);
  y += 5 + Math.max(cl.length, hs.length) * 4.3 + 1;
  const sl = doc.splitTextToSize(pdfText("Structure: " + structureLine(b.floors, b.structure, b.foundation)), W - 24);
  doc.text(sl, 12, y + 4);
  y += sl.length * 4.3 + 4;

  // Headline band
  doc.setFillColor(...STEEL);
  doc.roundedRect(12, y, W - 24, 22, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  const cols = [
    ["Rate with foundation", rs(r.withF.perSqft) + " /sq ft"],
    ["Without foundation", rs(r.withoutF.perSqft) + " /sq ft"],
    ["Roof-to-roof total", rsLakh(m.total)],
    ["Time on site", `${m.months} months`],
  ];
  const cw = (W - 24) / cols.length;
  cols.forEach(([k, v], i) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(k, 16 + i * cw, y + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    if (i === 0) doc.setTextColor(240, 179, 35);
    doc.text(v, 16 + i * cw, y + 16);
    doc.setTextColor(255, 255, 255);
  });
  doc.setTextColor(20, 20, 20);
  y += 28;

  // Changes from the standard package house
  const ch = quoteChanges(inputs, s.catalogue, s.model);
  if (ch.changes.length) {
    autoTable(doc, {
      startY: y,
      head: [[`Changes from standard ${ch.pkgName} (${rs(ch.base)} /sq ft)`, "From", "To", "Rs /sq ft"]],
      body: [...ch.changes.map((c) => [c.label, c.from, c.to, signed(c.delta)]), [{ content: "This house", colSpan: 3, styles: { fontStyle: "bold" } }, { content: rs(ch.now), styles: { fontStyle: "bold" } }]],
      styles: { fontSize: 8.5, cellPadding: 1.6 },
      headStyles: { fillColor: [235, 238, 241], textColor: 20 },
      columnStyles: { 3: { halign: "right" } },
      margin: { left: 12, right: 12 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  // BOQ
  const body: (string | { content: string; colSpan?: number; styles?: object })[][] = [];
  for (const g of GROUPS) {
    const ls = m.lines.filter((l) => l.group === g);
    if (!ls.length) continue;
    body.push([{ content: g, colSpan: 5, styles: { fillColor: [230, 238, 242], textColor: STEEL, fontStyle: "bold" } }]);
    for (const l of ls)
      body.push([
        s.catalogue[l.itemId]?.name ?? l.itemId,
        optionLabel(s.catalogue, l.itemId, l.optionId),
        `${qtyFmt(l.qty)} ${l.unit}`,
        rateNum(l.rate),
        num(l.amount),
      ]);
    const sub = ls.reduce((a, x) => a + x.amount, 0);
    body.push([{ content: `${g} subtotal`, colSpan: 4, styles: { fontStyle: "bold" } }, { content: num(sub), styles: { fontStyle: "bold", halign: "right" } }]);
  }
  const pct = (v: number) => `${v}%`;
  const sumRows: [string, number][] = [
    ["Direct cost", m.direct],
    [`Supervision (${num(s.model.salary)}/month x ${m.months} months / ${s.model.sites} sites)`, m.supervision],
    [`Site overheads (${pct(s.model.oh)} of direct cost)`, m.overheads],
    [`Design (Rs ${s.model.design}/sq ft)`, m.design],
    [`Contingency (${pct(s.model.cont)})`, m.contingency],
    [`Margin (${pct(s.model.margin)})`, m.margin],
    [s.model.gstOn ? `GST (${pct(s.model.gst)})` : "GST (not added)", m.gst],
  ];
  for (const [k, v] of sumRows) body.push([{ content: k, colSpan: 4 }, { content: num(v), styles: { halign: "right" } }]);
  body.push([
    { content: `Roof-to-roof total (${rs(m.perSqft)} /sq ft on ${num(m.bua)} sq ft)`, colSpan: 4, styles: { fontStyle: "bold" } },
    { content: num(m.total), styles: { fontStyle: "bold", halign: "right" } },
  ]);

  autoTable(doc, {
    startY: y,
    head: [["Item", "Brand / spec", "Qty", "Rate (Rs)", "Amount (Rs)"]],
    body,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.4, lineColor: [220, 220, 220], lineWidth: 0.1 },
    headStyles: { fillColor: BRICK, textColor: 255 },
    columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: 62 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    margin: { left: 12, right: 12, bottom: 18 },
  });
  y = lastY(doc) + 6;

  // Outside works and grand total
  const ob: (string | { content: string; colSpan?: number; styles?: object })[][] = [];
  for (const l of r.out.lines) ob.push([l.label, optionLabel(s.catalogue, l.itemId, l.optionId), `${qtyFmt(l.qty)} ${l.unit}`, rateNum(l.rate), num(l.amount)]);
  if (r.out.lines.length) {
    ob.push([{ content: "Outside works incl. contingency, margin" + (s.model.gstOn ? " and GST" : ""), colSpan: 4, styles: { fontStyle: "bold" } }, { content: num(r.out.total), styles: { fontStyle: "bold", halign: "right" } }]);
  }
  const totals: [string, number][] = [["Roof-to-roof total", m.total]];
  if (r.out.total) totals.push(["Outside works", r.out.total]);
  if (r.out.approvals) totals.push(["Map approval fees (government)", r.out.approvals]);
  if (r.out.registration)
    totals.push([`Stamp duty + registration (${STAMP_DUTY[inputs.outside.owner].label} + 1% on ${rs(r.out.propertyValue)})`, r.out.registration]);
  for (const [k, v] of totals) ob.push([{ content: k, colSpan: 4 }, { content: num(v), styles: { halign: "right" } }]);
  ob.push([
    { content: "Grand total for client", colSpan: 4, styles: { fontStyle: "bold", fontSize: 10 } },
    { content: `${num(r.grand)}  (${rsLakh(r.grand)})`, styles: { fontStyle: "bold", halign: "right", fontSize: 10 } },
  ]);
  autoTable(doc, {
    startY: y,
    head: [["Outside the house and totals", "Brand / spec", "Qty", "Rate (Rs)", "Amount (Rs)"]],
    body: ob,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.4, lineColor: [220, 220, 220], lineWidth: 0.1 },
    headStyles: { fillColor: STEEL, textColor: 255 },
    columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: 62 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    margin: { left: 12, right: 12, bottom: 18 },
  });
  y = lastY(doc) + 6;

  if (client.notes) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Notes", 12, y);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(client.notes, W - 24), 12, y + 5);
  }

  footer(
    doc,
    "Indicative quote, valid 30 days. Roof-to-roof covers everything under the roof; outside works and government charges are listed separately. Escalation clause applies if steel or cement prices move more than 5%.",
  );
  doc.save(`quote-${fileSafe(client.name || "client")}.pdf`);
}

export async function rateCardPdf(s: AppState, t: SlabTable, plinth: number) {
  const { doc, autoTable } = await newDoc();
  const W = doc.internal.pageSize.getWidth();
  let y = letterhead(doc, s.company, "Rate card");
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    doc.splitTextToSize(
      `Price per sq ft of built-up area, roof to roof, including GST. Reference house: ${num(plinth)} sq ft plinth per floor, 2 bedrooms and 2 toilets per floor, stair room on the roof, foundation 4.5 ft deep. Rounded up to the next Rs 50.`,
      W - 24,
    ),
    12,
    y,
  );
  y += 12;
  const head = [["Package", ...FLOOR_LABELS]];
  const body: string[][] = t.with.map((row, p) => [PACKAGES[p] + " (with foundation)", ...row.map((v) => num(v))]);
  t.without.forEach((row, p) => body.push([PACKAGES[p] + " (without foundation)", ...row.map((v) => num(v))]));
  body.push(["Foundation adds (Standard)", ...t.foundationAdds[1].map((v) => num(v))]);
  autoTable(doc, {
    startY: y,
    head,
    body,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: BRICK, textColor: 255 },
    columnStyles: { 0: { cellWidth: 70, fontStyle: "bold" }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    didParseCell: (d) => {
      if (d.section === "head" && d.column.index > 0) d.cell.styles.halign = "right";
      if (d.section === "body" && d.row.index >= 4 && d.row.index < 8) d.cell.styles.fillColor = [246, 245, 243];
    },
    margin: { left: 12, right: 12 },
  });
  y = lastY(doc) + 8;

  // What each package uses
  const keyItems = ["cement", "steel", "floortile", "walltile", "paintint", "frame", "shutter", "window", "elec", "sanitary", "cp", "wpterrace"];
  const bb = keyItems
    .filter((id) => s.catalogue[id])
    .map((id) => [s.catalogue[id].name, ...[0, 1, 2, 3].map((p) => optionLabel(s.catalogue, id, s.catalogue[id].packageDefaults[p]))]);
  bb.push(["Interiors", "-", "-", "False ceiling 20%, modular kitchen", "False ceiling 50%, modular kitchen, wardrobes"]);
  autoTable(doc, {
    startY: y,
    head: [["Brands by package", ...PACKAGES]],
    body: bb,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.5 },
    headStyles: { fillColor: STEEL, textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 38 } },
    margin: { left: 12, right: 12, bottom: 18 },
  });
  footer(
    doc,
    "Not included: boundary wall, gate, septic tank, borewell, electricity connection, map approval fees, stamp duty and registration. These are quoted separately for each plot. Rates revised monthly; escalation clause applies if steel or cement moves more than 5%.",
  );
  doc.save("rate-card.pdf");
}

