"use client";
import Link from "next/link";
import { Fragment, useMemo, useState, useSyncExternalStore } from "react";
import { fitSheet } from "@/lib/sheet";
import { CommitNum } from "@/components/CommitNum";
import { Modal, NumField, SelectField, TextField, toast } from "@/components/ui";
import { actions, orderedItems, useApp, useHydrated, type AppState } from "@/lib/store";
import { GROUPS, PACKAGES } from "@/lib/pricing";
import { COVERED_RESEARCH, FIXED_SECTIONS, isFixed, findingsFor, usedPrice, priceStats, sourceText, TARGET, tipFor, typicalResult, TYPICAL, usageIn, usageRule } from "@/lib/discover";
import { dayFmt, lakh, num, qtyFmt, rateFmt, slug } from "@/lib/format";
import type { CalcResult, CatItem, Group } from "@/lib/types";

type Pick = { itemId: string; optionId: string } | null;

type Tab = "items" | "fixed";
type Band = { key: string; label: string; items: CatItem[] };

/** The tab lives in the address (#fixed), so a link or reload lands on the same tab. */
function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
function useHash() {
  return useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
}
function goTab(t: Tab) {
  history.replaceState(null, "", t === "fixed" ? "#fixed" : window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export default function FindPrices() {
  const s = useApp();
  const hydrated = useHydrated();
  const admin = s.profile.role === "admin";
  const hash = useHash();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<"" | Group>("");
  const [todo, setTodo] = useState(false);
  const [pick, setPick] = useState<Pick>(null);
  const [addBrandTo, setAddBrandTo] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const all = orderedItems(s.catalogue);
  // A link to one item (/prices#civlab) opens the tab that item is on.
  const tab: Tab = hash === "fixed" || (s.catalogue[hash] && isFixed(s.catalogue[hash])) ? "fixed" : "items";
  const materials = all.filter((it) => !isFixed(it));
  const fixed = all.filter(isFixed);
  const items = tab === "fixed" ? fixed : materials;

  const typical = useMemo(() => typicalResult(s.catalogue, s.model), [s.catalogue, s.model]);
  const count = (id: string) => s.findings.filter((x) => x.itemId === id).length;
  const checked = items.filter((it) => count(it.id) >= TARGET).length;
  const term = q.trim().toLowerCase();
  const shown = items.filter(
    (it) =>
      (tab === "fixed" || !group || it.group === group) &&
      (!todo || count(it.id) < TARGET) &&
      (!term || (it.name + " " + it.options.map((o) => o.label).join(" ")).toLowerCase().includes(term)),
  );

  const bands: Band[] =
    tab === "fixed"
      ? FIXED_SECTIONS.map((sec) => ({ key: sec, label: sec, items: shown.filter((it) => (it.section || "Added by the team") === sec) }))
      : GROUPS.map((g) => ({ key: g, label: g === "Outside" ? "Outside the house (optional)" : g, items: shown.filter((it) => it.group === g) }));

  // Row numbers down the left, like a spreadsheet: count rows in display order.
  const starts: Record<string, number> = {};
  bands
    .flatMap((b) => b.items)
    .reduce((n, it) => {
      starts[it.id] = n;
      return n + it.options.length;
    }, 0);

  return (
    <div className={hydrated ? "" : "opacity-0"}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h1 className="text-2xl">Step 1. Find prices</h1>
          <p className="text-sm text-muted">
            {checked} of {items.length} {tab === "fixed" ? "costs" : "items"} have {TARGET}+ market prices · {s.findings.length} shop prices in all
          </p>
        </div>
        <div role="tablist" aria-label="Price sheets" className="flex rounded-lg border border-line bg-white p-1">
          {(
            [
              ["items", "Items and brands", materials.length],
              ["fixed", "Fixed costs", fixed.length],
            ] as const
          ).map(([t, label, n]) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => goTab(t)}
              className={"min-h-10 rounded-md px-3 text-[15px] font-semibold " + (tab === t ? "bg-brick text-white" : "text-fg hover:bg-bg2")}
            >
              {label} <span className={tab === t ? "text-white/80" : "text-muted"}>({n})</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 max-w-5xl text-sm text-muted">
        {tab === "fixed" ? (
          <>
            Labour, hire, transport and fees. These have no brand: one rate each. <strong className="text-fg">Check only</strong> rates (daily wages, hire,
            transport) are not added to quotes; they help you judge whether the labour contract rates are right.
          </>
        ) : (
          <>
            Things we buy, each brand or type on its own line. <strong className="text-fg">Online</strong> is what we found on the internet,{" "}
            <strong className="text-fg">Market</strong> is what shops told the team, <strong className="text-fg">We use</strong> goes into quotes.
          </>
        )}
      </p>

      <div className={"mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 " + (tab === "fixed" ? "sm:grid-cols-[minmax(0,28rem)_auto]" : "sm:grid-cols-[minmax(0,28rem)_14rem_auto]")}>
        <input className={"inp " + (tab === "items" ? "col-span-2 sm:col-span-1" : "")} type="search" placeholder={tab === "fixed" ? "Search, e.g. mason or JCB" : "Search, e.g. basin or Jaquar"} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        {tab === "items" && (
          <select className="inp" value={group} onChange={(e) => setGroup(e.target.value as Group | "")} aria-label="Show category">
            <option value="">All categories</option>
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
        <label className="flex min-h-11 items-center gap-2 px-1">
          <input type="checkbox" className="check" checked={todo} onChange={(e) => setTodo(e.target.checked)} />
          Only not checked
        </label>
      </div>

      <div className="xl-wrap full" role="region" aria-label="Price sheet" tabIndex={0} onScroll={fitSheet}>
        <table className="xl">
          <thead>
            <tr>
              <th className="n stick0 m-hide">#</th>
              <th className="stick1 m-hide">{tab === "fixed" ? "Cost" : "Item"}</th>
              <th>{tab === "fixed" ? "What it covers" : "Brand / type"}</th>
              <th className="r m-hide">Online ₹</th>
              <th className="r mk">Market ₹</th>
              <th className="r">We use ₹</th>
              <th className="m-hide">Per</th>
              <th className="r m-hide">Shops</th>
              <th className="m-hide">Online source</th>
              <th className="m-hide" title="Read only. Packages are made on Step 2, Make packages.">
                {tab === "fixed" ? "In quotes" : "In packages (set on Make packages)"}
              </th>
              <th>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {bands.map((b) =>
              !b.items.length ? null : (
                <Fragment key={b.key}>
                  <tr className="cat">
                    <td className="n stick0 m-hide" />
                    <td colSpan={10}>
                      <span className="stick-label">{b.label}</span>
                    </td>
                  </tr>
                  {b.items.map((it) => (
                    <ItemRows
                      key={it.id}
                      s={s}
                      it={it}
                      start={starts[it.id]}
                      admin={admin}
                      onInfo={() => setInfo(it.id)}
                      onPick={(optionId) => setPick({ itemId: it.id, optionId })}
                      onAddBrand={() => setAddBrandTo(it.id)}
                    />
                  ))}
                </Fragment>
              ),
            )}
          </tbody>
        </table>
        {hydrated && shown.length === 0 && <p className="p-6 text-center text-muted">Nothing matches.</p>}
      </div>
      <p className="mt-2 max-w-5xl text-sm text-muted">
        Type a price straight into the <strong className="text-fg">Market ₹</strong> column and press Enter. Each price you type is saved as one shop price, and
        the market price is the middle of them. <span className="xl-key mkt">Green</span> means quotes use the market price, <span className="xl-key">white</span>{" "}
        means they still use our estimate. Tap <strong className="text-fg">›</strong> to add the shop name or see where the online price came from. This page is
        only for finding market prices: which brand goes into which package is chosen on{" "}
        <Link href="/packages" className="text-steel underline">
          Step 2, Make packages
        </Link>
        .
      </p>

      {admin && (
        <button className="btn mt-4" onClick={() => setAddingItem(true)}>
          {tab === "fixed" ? "Add a fixed cost" : "Add an item that is missing"}
        </button>
      )}

      {tab === "fixed" && <SiteCosts s={s} typical={typical} admin={admin} />}
      {tab === "fixed" && <OtherChecks s={s} />}
      <div className="h-8" />

      <BrandSheet s={s} pick={pick} admin={admin} onClose={() => setPick(null)} />
      <ItemInfo
        s={s}
        itemId={info}
        typical={typical}
        admin={admin}
        onClose={() => setInfo(null)}
        onAddBrand={(id) => {
          setInfo(null);
          setAddBrandTo(id);
        }}
      />
      <AddBrand itemId={addBrandTo} s={s} onClose={() => setAddBrandTo(null)} />
      <AddItem open={addingItem} fixed={tab === "fixed"} onClose={() => setAddingItem(false)} />
    </div>
  );
}

/** Supervision, overheads, design, contingency, margin, GST: set as rates, not shop prices. */
const SITE_ROWS: { key: "salary" | "sites" | "oh" | "design" | "cont" | "margin" | "gst"; label: string; per: string; covers: string; amount?: (r: CalcResult) => number }[] = [
  { key: "salary", label: "Site supervisor salary", per: "month", covers: "One supervisor, for the months the house takes", amount: (r) => r.supervision },
  { key: "sites", label: "Sites per supervisor", per: "sites", covers: "Nearby sites can share one supervisor; the salary is split between them" },
  { key: "oh", label: "Site overheads", per: "% of direct cost", covers: "Water, power, tools, small transport, insurance, 1% labour cess", amount: (r) => r.overheads },
  { key: "design", label: "Design drawings", per: "₹ per sq ft", covers: "Architectural and structural drawings", amount: (r) => r.design },
  { key: "cont", label: "Contingency", per: "%", covers: "Price movement during the build", amount: (r) => r.contingency },
  { key: "margin", label: "Our margin", per: "%", covers: "Profit", amount: (r) => r.margin },
  { key: "gst", label: "GST", per: "%", covers: "Confirm the rate with your CA", amount: (r) => r.gst },
];

function SiteCosts({ s, typical, admin }: { s: AppState; typical: CalcResult; admin: boolean }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg">Supervision, office and margin</h2>
      <p className="mb-2 text-sm text-muted">
        Added on top of the items in every quote. The last column shows what each comes to in {TYPICAL.label}, which takes {typical.months} months.
      </p>
      <div className="xl-wrap">
        <table className="xl">
          <thead>
            <tr>
              <th className="n stick0 m-hide">#</th>
              <th className="stick1">Cost</th>
              <th className="r mk">Rate</th>
              <th className="m-hide">Per</th>
              <th className="m-hide">What it covers</th>
              <th className="r">In a typical house</th>
            </tr>
          </thead>
          <tbody>
            {SITE_ROWS.map((r, i) => (
              <tr key={r.key}>
                <td className="n stick0 m-hide">{i + 1}</td>
                <th scope="row" className="stick1 item font-semibold">
                  {r.label}
                  <span className="m-only small">
                    {r.per}: {r.covers}
                  </span>
                </th>
                <td className={"r mk " + (admin ? "in" : "")}>
                  {admin ? <CellNum value={s.model[r.key]} ariaLabel={r.label} onCommit={(v) => actions.setModel(r.key, v)} /> : num(s.model[r.key])}
                </td>
                <td className="unit m-hide">{r.per}</td>
                <td className="text-muted m-hide">{r.covers}</td>
                <td className="r font-semibold">{r.amount ? lakh(r.amount(typical)) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ItemRows({
  s,
  it,
  start,
  admin,
  onInfo,
  onPick,
  onAddBrand,
}: {
  s: AppState;
  it: CatItem;
  start: number;
  admin: boolean;
  onInfo: () => void;
  onPick: (optionId: string) => void;
  onAddBrand: () => void;
}) {
  const found = findingsFor(s.findings, it.id);
  const nameBtn = (
    <button type="button" className="text-left font-semibold underline decoration-dotted decoration-1 underline-offset-2" onClick={onInfo} aria-label={`About ${it.name}`}>
      {it.name}
    </button>
  );
  return (
    <>
      {/* On phones the item is a heading row above its brands. */}
      <tr className="m-only m-item">
        <td colSpan={11}>
          {nameBtn}
          <span className="ml-2 text-xs text-muted">per {it.unit}</span>
          {found.length >= TARGET && <span className="ok">Checked</span>}
          {admin && !isFixed(it) && (
            <button type="button" className="add ml-2" onClick={onAddBrand}>
              + brand
            </button>
          )}
        </td>
      </tr>
      {it.options.map((o, i) => {
        const st = priceStats(found.filter((f) => f.optionId === o.id).map((f) => f.price));
        const use = usedPrice(o, st?.middle);
        const on = o.online?.price ?? null;
        const used = PACKAGES.filter((_, p) => it.packageDefaults[p] === o.id);
        const last = i === it.options.length - 1;
        return (
          <tr key={o.id} id={i === 0 ? it.id : undefined} className={last ? "end" : ""}>
            <td className="n stick0 m-hide">{start + i + 1}</td>
            {i === 0 && (
              <th scope="rowgroup" rowSpan={it.options.length} className="stick1 item m-hide">
                {nameBtn}
                {found.length >= TARGET && <span className="ok">Checked</span>}
                {admin && !isFixed(it) && (
                  <button type="button" className="add" onClick={onAddBrand}>
                    + brand
                  </button>
                )}
              </th>
            )}
            <td className="brand">
              {o.label}
              <span className="m-only small">
                Online {on != null ? rateFmt(on) : "not found"}
                {used.length > 0 && !it.ref ? ` · ${used.length === 4 ? "All packages" : used.join(", ")}` : ""}
                {it.ref ? " · check only" : ""}
              </span>
            </td>
            <td className="r m-hide">{on != null ? rateFmt(on) : <span className="text-muted">–</span>}</td>
            <td className="r mk in">
              <CellNum
                value={st ? st.middle : null}
                ariaLabel={`Market price for ${o.label}`}
                onCommit={(v) => {
                  actions.addFinding({ itemId: it.id, optionId: o.id, price: v, shop: "", place: "", note: "Typed in the sheet" });
                  toast(`Saved ₹${v} for ${o.label}`);
                }}
              />
            </td>
            <td className={"r use" + (st ? " mkt" : "")}>
              {rateFmt(use)}
              {st && <span className="m-only small">{st.count} shop{st.count > 1 ? "s" : ""}</span>}
            </td>
            <td className="unit m-hide">{it.unit}</td>
            <td className="r text-muted m-hide">{st ? st.count : ""}</td>
            <td className="src m-hide" title={o.online?.note || o.online?.source}>
              {o.online?.url ? (
                <a href={o.online.url} target="_blank" rel="noreferrer">
                  {o.online.source}
                </a>
              ) : (
                <span className="text-muted">{o.online?.source ?? ""}</span>
              )}
            </td>
            <td className="pk m-hide">{it.ref ? "Check only" : isFixed(it) ? (used.length === 4 || it.options.length === 1 ? "Yes" : used.join(", ")) : used.length === 4 ? "All" : used.join(", ")}</td>
            <td className="go">
              <button type="button" onClick={() => onPick(o.id)} aria-label={`Add a market price for ${o.label}`}>
                ›
              </button>
            </td>
          </tr>
        );
      })}
    </>
  );
}

/** A spreadsheet cell you type a number into. Saves on Enter or when you leave it. */
function CellNum({ value, onCommit, ariaLabel }: { value: number | null; onCommit: (v: number) => void; ariaLabel: string }) {
  const [txt, setTxt] = useState<string | null>(null);
  const commit = () => {
    if (txt == null) return;
    const v = parseFloat(txt);
    setTxt(null);
    if (Number.isFinite(v) && v > 0 && v !== value) onCommit(v);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder=""
      value={txt ?? (value != null ? rateFmt(value).replace("₹", "") : "")}
      onFocus={(e) => {
        setTxt("");
        e.currentTarget.select();
      }}
      onChange={(e) => setTxt(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setTxt(null);
          setTimeout(() => (e.target as HTMLInputElement).blur());
        }
      }}
    />
  );
}

/** One item: how much a house needs, what to ask the shop. */
function ItemInfo({
  s,
  itemId,
  typical,
  admin,
  onClose,
  onAddBrand,
}: {
  s: AppState;
  itemId: string | null;
  typical: CalcResult;
  admin: boolean;
  onClose: () => void;
  onAddBrand: (id: string) => void;
}) {
  const it = itemId ? s.catalogue[itemId] : undefined;
  if (!it) return null;
  const use = usageIn(typical, it.id);
  const tip = tipFor(it.id);
  return (
    <Modal open onClose={onClose} title={it.name}>
      <p className="-mt-2 mb-4 text-muted">
        {it.group} · per {it.unit} · {it.options.length} brands and types
      </p>
      <div className="space-y-3">
        <p>
          <span className="font-semibold">How much: </span>
          {usageRule(it, s.model)}
        </p>
        {use.amount > 0 && (
          <p className="text-muted">
            In {TYPICAL.label}: about {qtyFmt(use.qty)} {it.unit}, {lakh(use.amount)}, which is {(use.share * 100).toFixed(1)}% of the house price.
          </p>
        )}
        {tip && (
          <p>
            <span className="font-semibold">Ask the shop: </span>
            {tip}
          </p>
        )}
      </div>
      {admin && (
        <button className="btn mt-5 w-full" onClick={() => onAddBrand(it.id)}>
          Add a brand or type
        </button>
      )}
    </Modal>
  );
}

/** One brand: its online price and source, the shop prices, and a form to add one. */
function BrandSheet({ s, pick, admin, onClose }: { s: AppState; pick: Pick; admin: boolean; onClose: () => void }) {
  const it = pick ? s.catalogue[pick.itemId] : undefined;
  const o = it?.options.find((x) => x.id === pick?.optionId);
  if (!it || !o) return null;
  const found = findingsFor(s.findings, it.id).filter((f) => f.optionId === o.id);
  const st = priceStats(found.map((f) => f.price));
  const used = PACKAGES.filter((_, p) => it.packageDefaults[p] === o.id);
  const me = s.profile.name || "Someone";
  return (
    <Modal open onClose={onClose} title={o.label}>
      <p className="-mt-2 mb-4 text-muted">
        {it.name} · per {it.unit}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line p-3">
          <div className="text-sm text-muted">Online price</div>
          <div className="tnum text-2xl font-bold">{o.online?.price != null ? rateFmt(o.online.price) : "–"}</div>
          <div className="mt-1 text-xs text-muted">
            {o.online ? (
              <>
                {o.online.url ? (
                  <a href={o.online.url} target="_blank" rel="noreferrer" className="text-steel underline">
                    {o.online.source}
                  </a>
                ) : (
                  o.online.source
                )}
                , {dayFmt(o.online.at)}
                {o.online.note && <span className="mt-1 block text-fg">{o.online.note}</span>}
              </>
            ) : (
              "Not looked up yet"
            )}
          </div>
        </div>
        <div className="rounded-lg border border-line p-3">
          <div className="text-sm text-muted">Market price</div>
          <div className="tnum text-2xl font-bold">{st ? rateFmt(st.middle) : "–"}</div>
          <div className="mt-1 text-xs text-muted">
            {st ? (st.count > 1 ? `Middle of ${st.count} shops, ${rateFmt(st.low)} to ${rateFmt(st.high)}` : "From 1 shop") : "No shop prices yet"}
          </div>
        </div>
        <div className="rounded-lg border-2 border-brick p-3">
          <div className="text-sm text-muted">Price we use</div>
          {st ? (
            <div className="tnum text-2xl font-bold">{rateFmt(st.middle)}</div>
          ) : admin ? (
            <CommitNum value={o.rate} onCommit={(v) => actions.setRate(it.id, o.id, v)} ariaLabel="Our estimate" className="mt-1" />
          ) : (
            <div className="tnum text-2xl font-bold">{rateFmt(o.rate)}</div>
          )}
          <div className="mt-1 text-xs text-muted">{st ? "The market price" : `Our estimate: ${sourceText(o)}`}</div>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">{used.length ? `Used in ${used.join(", ")}.` : "Not used in any package."}</p>

      <h3 className="mt-5 mb-2 text-base">Shop prices ({found.length})</h3>
      {found.length > 0 && (
        <ul className="mb-3 divide-y divide-line rounded-lg border border-line">
          {found.map((f) => (
            <li key={f.id} className="flex items-start justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <strong className="tnum">{rateFmt(f.price)}</strong> <span className="text-muted">· {[f.shop, f.place].filter(Boolean).join(", ") || "Shop not given"}</span>
                <div className="text-xs text-muted">
                  {f.by}, {dayFmt(f.at)}
                  {f.note && ` · ${f.note}`}
                </div>
              </div>
              {(admin || f.by === me) && (
                <button className="btn btn-sm btn-ghost text-muted" onClick={() => confirm("Delete this price?") && actions.removeFinding(f.id)}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <AddShopPrice key={o.id} it={it} optionId={o.id} name={s.profile.name} />

      {admin && it.options.length > 1 && !used.length && (
        <button
          className="btn btn-sm btn-ghost mt-4 text-muted"
          onClick={() => {
            if (confirm(`Remove ${o.label} from the list?`)) {
              actions.removeOption(it.id, o.id);
              onClose();
            }
          }}
        >
          Remove this brand from the list
        </button>
      )}
    </Modal>
  );
}

function AddShopPrice({ it, optionId, name }: { it: CatItem; optionId: string; name: string }) {
  const blank = { price: 0, shop: "", place: "", note: "" };
  const [f, setF] = useState(blank);
  const [who, setWho] = useState("");
  return (
    <form
      className="space-y-3 rounded-lg bg-bg2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!(f.price > 0)) return toast("Enter the price");
        if (!name && who.trim()) actions.setProfile({ name: who.trim() });
        actions.addFinding({ itemId: it.id, optionId, price: f.price, shop: f.shop, place: f.place, note: f.note });
        setF(blank);
        toast("Shop price saved");
      }}
    >
      <h3 className="text-base">Add a shop price</h3>
      {!name && <TextField label="Your name (saved for next time)" value={who} onChange={setWho} />}
      <div className="grid grid-cols-2 gap-3">
        <NumField label={`₹ per ${it.unit}`} value={f.price} onChange={(v) => setF({ ...f, price: v })} />
        <TextField label="Shop or dealer" value={f.shop} onChange={(v) => setF({ ...f, shop: v })} placeholder="Gupta Traders" />
        <TextField label="Place" value={f.place} onChange={(v) => setF({ ...f, place: v })} placeholder="Deoria" />
        <TextField label="Note" value={f.note} onChange={(v) => setF({ ...f, note: v })} placeholder="with delivery" />
      </div>
      <button type="submit" className="btn btn-primary w-full">
        Save shop price
      </button>
    </form>
  );
}

function AddBrand({ itemId, s, onClose }: { itemId: string | null; s: AppState; onClose: () => void }) {
  const it = itemId ? s.catalogue[itemId] : undefined;
  const [f, setF] = useState({ label: "", rate: 0, source: "", url: "" });
  if (!it) return null;
  return (
    <Modal open onClose={onClose} title={`Add a brand or type: ${it.name}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.label.trim() || !(f.rate > 0)) return toast("Enter the name and online price");
          actions.addOption(it.id, {
            label: f.label.trim(),
            rate: f.rate,
            low: f.rate,
            high: f.rate,
            online: f.source.trim() ? { price: f.rate, source: f.source.trim(), url: f.url.trim() || undefined, at: new Date().toISOString() } : undefined,
            source: { name: "Entered by the team", at: new Date().toISOString() },
          });
          setF({ label: "", rate: 0, source: "", url: "" });
          onClose();
          toast("Brand added");
        }}
      >
        <TextField label="Brand or type" value={f.label} onChange={(v) => setF({ ...f, label: v })} placeholder="e.g. Shyam Steel" />
        <NumField label={`Price, ₹ per ${it.unit}`} value={f.rate} onChange={(v) => setF({ ...f, rate: v })} />
        <TextField label="Seen online at (optional)" value={f.source} onChange={(v) => setF({ ...f, source: v })} placeholder="e.g. IndiaMART" />
        <TextField label="Link (optional)" value={f.url} onChange={(v) => setF({ ...f, url: v })} placeholder="https://" />
        <button type="submit" className="btn btn-primary w-full">
          Add
        </button>
      </form>
    </Modal>
  );
}

/** Research items that are not about one item's price: labour, market, competitors. */
function OtherChecks({ s }: { s: AppState }) {
  const all = s.research.flatMap((g) => g.items).filter((i) => !COVERED_RESEARCH.has(i.id));
  const done = all.filter((i) => s.researchStatus[i.id]?.done).length;
  return (
    <section className="mt-8 mb-6">
      <h2 className="text-lg">Other things to find out</h2>
      <p className="mb-2 text-muted">
        Not item prices, but they decide our rates and packages. {done} of {all.length} done.
      </p>
      <ul className="card divide-y divide-line">
        {all.map((i) => {
          const st = s.researchStatus[i.id];
          return (
            <li key={i.id} className="px-4 py-3">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="check mt-0.5" checked={!!st?.done} onChange={(e) => actions.setResearch(i.id, { done: e.target.checked })} />
                <span>
                  <span className={"block " + (st?.done ? "text-muted line-through" : "")}>{i.title}</span>
                  {i.detail && <span className="block text-sm text-muted">{i.detail}</span>}
                  {st?.done && st.by && (
                    <span className="block text-xs text-muted">
                      Done by {st.by}, {dayFmt(st.at)}
                    </span>
                  )}
                </span>
              </label>
              <NoteBox id={i.id} value={st?.notes ?? ""} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function NoteBox({ id, value }: { id: string; value: string }) {
  const [txt, setTxt] = useState<string | null>(null);
  return (
    <input
      className="inp mt-2"
      placeholder="What you found"
      aria-label="Notes"
      value={txt ?? value}
      onChange={(e) => setTxt(e.target.value)}
      onBlur={() => {
        if (txt != null && txt !== value) actions.setResearch(id, { notes: txt });
        setTxt(null);
      }}
    />
  );
}

function AddItem({ open, fixed, onClose }: { open: boolean; fixed: boolean; onClose: () => void }) {
  const [f, setF] = useState({ group: "Finishes" as Group, name: "", unit: "sqft", label: "", rate: 0 });
  return (
    <Modal open={open} onClose={onClose} title={fixed ? "Add a fixed cost" : "Add an item"}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim() || !f.label.trim()) return;
          const optId = slug(f.label).replace(/-/g, "").slice(0, 12) || "opt";
          actions.addItem({
            id: slug(f.name),
            group: fixed ? "Structure" : f.group,
            ...(fixed ? { kind: "fixed" as const, section: "Added by the team" } : {}),
            name: f.name.trim(),
            unit: f.unit,
            packageDefaults: [optId, optId, optId, optId],
            options: [{ id: optId, label: f.label.trim(), rate: f.rate, low: f.rate, high: f.rate, source: { name: "Entered by the team", at: new Date().toISOString() } }],
          });
          setF({ ...f, name: "", label: "", rate: 0 });
          onClose();
          toast("Item added");
        }}
      >
        {!fixed && <SelectField label="Category" value={f.group} onChange={(v) => setF({ ...f, group: v })} options={GROUPS.map((g) => ({ value: g, label: g }))} />}
        <TextField label={fixed ? "Name" : "Item name"} value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder={fixed ? "e.g. Site cleaning at handover" : "e.g. Solar water heater"} />
        <SelectField
          label="How it is charged"
          value={f.unit}
          onChange={(v) => setF({ ...f, unit: v })}
          options={[
            { value: "sqft", label: "Per sq ft of built-up area" },
            { value: "set", label: "One lump sum per house" },
          ]}
        />
        <TextField label={fixed ? "What it covers" : "First brand or type"} value={f.label} onChange={(v) => setF({ ...f, label: v })} />
        <NumField label="Price ₹" value={f.rate} onChange={(v) => setF({ ...f, rate: v })} />
        <button type="submit" className="btn btn-primary w-full">
          Add item
        </button>
      </form>
    </Modal>
  );
}
