"use client";
/**
 * The spreadsheets shared by Make packages and Price a house:
 * BuildUp (how the item total becomes the price per sq ft) and ItemSheet (every item, quantity × rate).
 * On phones the same tables drop to three columns; cells marked m-only / m-hide switch over.
 */
import Link from "next/link";
import { Fragment, useState, useSyncExternalStore } from "react";
import { ceilTo, GROUPS, NOT_INCLUDED } from "@/lib/pricing";
import { findingsFor, howCounted } from "@/lib/discover";
import { fitSheet } from "@/lib/sheet";
import { inr, lakh, num, qtyFmt, rateFmt } from "@/lib/format";
import type { AppState } from "@/lib/store";
import type { BoqLine, BuildingInputs, CalcResult, Group, Model } from "@/lib/types";

export const GROUP_LABEL: Record<Group, string> = {
  Foundation: "Foundation (नींव)",
  Structure: "Structure (ढांचा): RCC frame, walls, plaster",
  Finishes: "Finishes: tiles, paint, waterproofing",
  "Doors & windows": "Doors and windows",
  Services: "Electrical and plumbing (बिजली, पानी)",
  Interiors: "Interiors",
  Outside: "Outside the house",
};

/** How the item total becomes the price per sq ft, one step at a time. */
export function BuildUp({ title, sub, r, K, priceLabel }: { title: string; sub: string; r: CalcResult; K: Model; priceLabel?: string }) {
  const B = r.bua || 1;
  const byGroup = GROUPS.map((g) => ({ g, amt: r.lines.filter((l) => l.group === g).reduce((a, l) => a + l.amount, 0) })).filter((x) => x.amt > 0);
  const cost = r.direct + r.supervision + r.overheads + r.design;
  const rows: { label: string; how: string; amt: number; kind?: "sub" | "tot" }[] = [
    ...byGroup.map((x) => ({ label: GROUP_LABEL[x.g], how: "Items in the sheet below", amt: x.amt })),
    { label: "Materials and labour", how: "All items added up", amt: r.direct, kind: "sub" },
    { label: "Site supervisor", how: `₹${num(K.salary)} a month × ${r.months} months, shared by ${K.sites} sites`, amt: r.supervision },
    { label: "Site overheads", how: `${K.oh}% of materials and labour: water, power, tools, small transport, insurance, labour cess`, amt: r.overheads },
    { label: "Design drawings", how: `₹${num(K.design)} per sq ft`, amt: r.design },
    { label: "Building cost", how: "", amt: cost, kind: "sub" },
    { label: "Contingency", how: `${K.cont}% for price changes during the build`, amt: r.contingency },
    { label: "Our margin", how: `${K.margin}%`, amt: r.margin },
    { label: "Before GST", how: "", amt: r.preGst, kind: "sub" },
    ...(r.gst ? [{ label: "GST", how: `${K.gst}%`, amt: r.gst }] : []),
    { label: "Total for this house", how: `÷ ${num(r.bua)} sq ft = ₹${num(r.perSqft)} per sq ft`, amt: r.total, kind: "tot" },
  ];
  return (
    <section>
      <h2 className="text-lg">{title}</h2>
      <p className="mb-2 text-sm text-muted">{sub}</p>
      <div className="xl-wrap">
        <table className="xl">
          <thead>
            <tr>
              <th className="n stick0 m-hide">#</th>
              <th className="stick1">Step</th>
              <th className="m-hide">How it is worked out</th>
              <th className="r">Amount</th>
              <th className="r">
                ₹ / sq ft
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={x.label} className={x.kind ?? ""}>
                <td className="n stick0 m-hide">{i + 1}</td>
                <th scope="row" className="stick1 item">
                  {x.label}
                  {x.how && <span className="m-only small">{x.how}</span>}
                </th>
                <td className="why m-hide">{x.how}</td>
                <td className="r">{lakh(x.amt)}</td>
                <td className="r">₹{num(x.amt / B)}</td>
              </tr>
            ))}
            {priceLabel && (
              <tr className="price">
                <td className="n stick0 m-hide" />
                <th scope="row" className="stick1 item">
                  {priceLabel}
                  <span className="m-only small">Rounded up to the next ₹50</span>
                </th>
                <td className="why m-hide">Rounded up to the next ₹50</td>
                <td className="r">{lakh(ceilTo(r.perSqft) * r.bua)}</td>
                <td className="r">₹{num(ceilTo(r.perSqft))}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type Choose = {
  label: string;
  onPick: (itemId: string, optionId: string) => void;
  changed?: (itemId: string) => boolean;
  /** Offer "Not included" for every item (quotes). */
  allowNone?: boolean;
};
type NotInRow = { id: string; name: string; note: string; action?: { label: string; onClick: () => void } };

/** Phones and small tablets get the folded, three-column sheet. */
const PHONE = "(max-width: 820px)";
function subscribePhone(cb: () => void) {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
function useIsPhone() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
}

/** Every item for this house: what we give, how much, rate, amount, and how the quantity is counted. */
export function ItemSheet({
  s,
  r,
  I,
  choose,
  notIn,
}: {
  s: AppState;
  r: CalcResult;
  I: BuildingInputs;
  /** When given, the brand cell is a drop-down. */
  choose?: Choose;
  /** Rows listed at the end, e.g. "Not in Basic". */
  notIn?: { title: string; rows: NotInRow[] };
}) {
  const B = r.bua || 1;
  // Categories fold open and shut. On phones they start shut, so the totals read like a short list.
  const phone = useIsPhone();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (g: string) => open[g] ?? !phone;
  const order = GROUPS.flatMap((g) => r.lines.filter((l) => l.group === g));
  return (
    <div className="xl-wrap full" role="region" aria-label="Items" tabIndex={0} onScroll={fitSheet}>
      <table className="xl">
        <thead>
          <tr>
            <th className="n stick0 m-hide">#</th>
            <th className="stick1">Item</th>
            <th className={"m-hide " + (choose ? "mk" : "")}>What we give (brand / type)</th>
            <th className="r">How much</th>
            <th className="m-hide">Unit</th>
            <th className="r m-hide">Rate ₹</th>
            <th className="r">Amount ₹</th>
            <th className="r m-hide">₹ / sq ft</th>
            <th className="m-hide">How we count it</th>
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((g) => {
            const lines = r.lines.filter((l) => l.group === g);
            if (!lines.length) return null;
            const sum = lines.reduce((a, l) => a + l.amount, 0);
            const shown = isOpen(g);
            return (
              <Fragment key={g}>
                <tr className="cat fold">
                  <td className="n stick0 m-hide" />
                  <td colSpan={8}>
                    <button type="button" className="stick-label cat-btn" aria-expanded={shown} onClick={() => setOpen({ ...open, [g]: !shown })}>
                      <span className="chev" aria-hidden>
                        {shown ? "▾" : "▸"}
                      </span>
                      <span className="cat-text">
                        <span>{GROUP_LABEL[g]}</span>
                        <span className="cat-amt">
                          {lines.length} items · {inr(sum)} · ₹{num(sum / B)}/sq ft
                        </span>
                      </span>
                    </button>
                  </td>
                </tr>
                {shown &&
                  lines.map((l) => <Line key={l.group + l.itemId} s={s} l={l} n={order.indexOf(l) + 1} I={I} B={B} choose={choose} />)}
                {shown && (
                <tr className="sub">
                  <td className="n stick0 m-hide" />
                  <th scope="row" className="stick1 item">
                    {g} total
                  </th>
                  <td className="m-hide" />
                  <td />
                  <td className="m-hide" colSpan={2} />
                  <td className="r">{inr(sum)}</td>
                  <td className="r m-hide">₹{num(sum / B)}</td>
                  <td className="m-hide" />
                </tr>
                )}
              </Fragment>
            );
          })}
          <tr className="tot">
            <td className="n stick0 m-hide" />
            <th scope="row" className="stick1 item">
              All items
              <span className="m-only small">Supervision, overheads, margin and GST go on top</span>
            </th>
            <td colSpan={4} className="why m-hide">
              Supervision, overheads, margin and GST are added on top (see above)
            </td>
            <td className="m-only" />
            <td className="r">{inr(r.direct)}</td>
            <td className="r m-hide">₹{num(r.direct / B)}</td>
            <td className="m-hide" />
          </tr>
          {notIn && notIn.rows.length > 0 && (
            <>
              <tr className="cat">
                <td className="n stick0 m-hide" />
                <td colSpan={8}>
                  <span className="stick-label">{notIn.title}</span>
                </td>
              </tr>
              {notIn.rows.map((x) => (
                <tr key={x.id} className="off">
                  <td className="n stick0 m-hide" />
                  <th scope="row" className="stick1 item">
                    {x.name}
                    <span className="m-only small">{x.note}</span>
                  </th>
                  <td colSpan={7} className="why m-hide">
                    {x.note}
                    {x.action && (
                      <button type="button" className="ml-3 font-semibold text-steel underline" onClick={x.action.onClick}>
                        {x.action.label}
                      </button>
                    )}
                  </td>
                  <td className="m-only r" colSpan={2}>
                    {x.action && (
                      <button type="button" className="btn btn-sm" onClick={x.action.onClick}>
                        {x.action.label}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Line({ s, l, n, I, B, choose }: { s: AppState; l: BoqLine; n: number; I: BuildingInputs; B: number; choose?: Choose }) {
  const it = s.catalogue[l.itemId];
  const o = it.options.find((x) => x.id === l.optionId) ?? it.options[0];
  const shops = findingsFor(s.findings, it.id).filter((f) => f.optionId === o.id).length;
  const pick = !!choose && (it.options.length > 1 || !!choose.allowNone);
  const changed = choose?.changed?.(it.id);
  const how = howCounted(l.group, l.itemId, l.qty, I, s.model, B);
  const brand = (cls: string) =>
    pick ? (
      <select className={cls} aria-label={`${it.name}, brand in ${choose!.label}`} value={o.id} onChange={(e) => choose!.onPick(it.id, e.target.value)}>
        {it.options.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label} · {rateFmt(x.rate)}
          </option>
        ))}
        {choose!.allowNone && <option value={NOT_INCLUDED}>Not included (client arranges it)</option>}
      </select>
    ) : (
      <span className={cls}>{o.label}</span>
    );
  return (
    <tr className={changed ? "chg" : ""}>
      <td className="n stick0 m-hide">{n}</td>
      <th scope="row" className="stick1 item">
        <Link href={`/prices#${it.id}`} className="font-semibold hover:underline">
          {it.name}
        </Link>
        {/* On phones the brand and the counting rule sit under the item name. */}
        {brand("m-only m-brand")}
        <span className="m-only small">{how}</span>
      </th>
      <td className={"brand m-hide " + (pick ? "in" : "")}>
        {brand("")}
        {changed && <span className="chg-tag">changed for this client</span>}
      </td>
      <td className="r">
        {qtyFmt(l.qty)}
        <span className="m-only small">
          {l.unit} × {rateFmt(l.rate)}
        </span>
      </td>
      <td className="unit m-hide">{l.unit}</td>
      <td className={"r m-hide " + (shops ? "mkt" : "")} title={shops ? `Middle of ${shops} shop price${shops > 1 ? "s" : ""}` : "Our estimate, not checked at shops yet"}>
        {rateFmt(l.rate)}
      </td>
      <td className="r font-semibold">{inr(l.amount)}</td>
      <td className="r m-hide">₹{num(l.amount / B)}</td>
      <td className="why m-hide">{how}</td>
    </tr>
  );
}
