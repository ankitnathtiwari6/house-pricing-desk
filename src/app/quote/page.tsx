"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Check, Modal, NumField, PageTitle, Segmented, SelectField, Stepper, TextField, toast } from "@/components/ui";
import { actions, emptyClient, usePriced, useHydrated, type AppState } from "@/lib/store";
import { useQuoteResult, type QuoteResult } from "@/lib/useQuote";
import { ceilTo, FLOOR_LABELS, NOT_INCLUDED, PACKAGES, STAMP_DUTY, packageInteriors } from "@/lib/pricing";
import { quoteChanges, type Change } from "@/lib/changes";

type Changes = ReturnType<typeof quoteChanges>;
import { BuildUp, ItemSheet } from "@/components/Sheets";
import { StructureBox } from "@/components/StructureBox";
import { PlanDrawing } from "@/components/PlanDrawing";
import { boqCsv, download, fileSafe, optionLabel, quotePdf, summaryText } from "@/lib/exporters";
import { TARGET } from "@/lib/discover";
import { inr, lakh, num, qtyFmt, rateFmt } from "@/lib/format";
import type { BuildingInputs, Client, OutsideInputs, OwnerType, PackageIndex } from "@/lib/types";

export default function PriceAHouse() {
  const s = usePriced();
  const hydrated = useHydrated();
  const r = useQuoteResult(s);
  const { client, savedId, inputs } = s.draft;
  const ch = useMemo(() => quoteChanges(inputs, s.catalogue, s.model), [inputs, s.catalogue, s.model]);
  const found = (id: string) => s.findings.filter((f) => f.itemId === id).length;
  const usedIds = [...new Set(r.main.lines.map((l) => l.itemId))];
  const checked = usedIds.filter((id) => found(id) >= TARGET).length;
  const setOv = (itemId: string, optionId: string) =>
    actions.setDraft((d) => {
      const ov = { ...d.inputs.overrides };
      if (optionId === s.catalogue[itemId].packageDefaults[d.inputs.pkg]) delete ov[itemId];
      else ov[itemId] = optionId;
      return { ...d, inputs: { ...d.inputs, overrides: ov } };
    });
  const removed = Object.entries(inputs.overrides)
    .filter(([id, v]) => v === NOT_INCLUDED && s.catalogue[id])
    .map(([id]) => ({
      id,
      name: s.catalogue[id].name,
      note: "Removed for this client",
      action: { label: "Add back", onClick: () => setOv(id, s.catalogue[id].packageDefaults[inputs.pkg]) },
    }));

  return (
    <div className={"pb-24 lg:pb-0 " + (hydrated ? "" : "opacity-0")}>
      <PageTitle
        title="Step 3. Price a house"
        sub={
          savedId ? (
            <>
              Editing the saved quote{client.name ? ` for ${client.name}` : ""}.{" "}
              <button className="font-semibold text-brick underline" onClick={() => actions.newQuote()}>
                Start a new one
              </button>
            </>
          ) : (
            "Start from a package. Change anything the client wants; the price per sq ft moves and shows why."
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <Inputs s={s} />
        <div className="min-w-0 space-y-5">
          <Price s={s} r={r} ch={ch} />
          <Changes ch={ch} r={r} />
          <PlanDrawing I={inputs.building} />
          <BuildUp title={`How we get to ${inr(r.main.perSqft)} per sq ft`} sub="Read from the top. Every number comes from the item sheet below and our rates." r={r.main} K={s.model} />
        </div>
      </div>

      <section className="mt-8">
        <h2 className="text-lg">What this house gets, item by item</h2>
        <p className="mb-2 text-sm text-muted">
          {PACKAGES[inputs.pkg]} brands. To change one for this client, or leave an item out, use the yellow cells. Prices checked at shops: {checked} of{" "}
          {usedIds.length} items
          {checked < usedIds.length && (
            <>
              , the rest are our estimates (
              <Link href="/prices" className="text-steel underline">
                find prices
              </Link>
              )
            </>
          )}
          .
        </p>
        <ItemSheet
          s={s}
          r={r.main}
          I={inputs.building}
          choose={{ label: "this quote", onPick: setOv, changed: (id) => !!inputs.overrides[id], allowNone: true }}
          notIn={{ title: "Left out for this client", rows: removed }}
        />
      </section>

      <Extras s={s} r={r} />
      <PriceBar r={r} ch={ch} />
    </div>
  );
}

/* ------------------------------------------------------------------ inputs */

function Inputs({ s }: { s: AppState }) {
  const { inputs } = s.draft;
  const b = inputs.building;
  const o = inputs.outside;
  const setB = (patch: Partial<BuildingInputs>) => actions.setDraft((d) => ({ ...d, inputs: { ...d.inputs, building: { ...d.inputs.building, ...patch } } }));
  const setO = (patch: Partial<OutsideInputs>) => actions.setDraft((d) => ({ ...d, inputs: { ...d.inputs, outside: { ...d.inputs.outside, ...patch } } }));
  const setPkg = (pkg: PackageIndex) =>
    actions.setDraft((d) => ({ ...d, inputs: { ...d.inputs, pkg, overrides: {}, building: { ...d.inputs.building, ...packageInteriors(pkg) } } }));
  const height = b.height > 0 ? b.height : 10;

  return (
    <div className="space-y-3">
      <section className="card space-y-4 p-4">
        <h2 className="text-lg">1. The house</h2>
        <NumField label="Plinth area per floor" suffix="sq ft" value={b.plinth} step={50} onChange={(v) => setB({ plinth: v })} />
        <div>
          <span className="mb-1 block text-sm font-medium">Floors</span>
          <Segmented label="Floors" value={b.floors} onChange={(v) => setB({ floors: v, structure: {} })} options={FLOOR_LABELS.map((l, i) => ({ value: i + 1, label: l }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Ceiling height (छत की ऊंचाई)" suffix="ft" value={height} step={0.5} min={8} max={15} onChange={(v) => setB({ height: v })} hint="Standard 10 ft" />
          {b.foundation ? (
            <NumField label="Foundation depth (नींव)" suffix="ft" value={b.depth} step={0.5} min={2} max={12} onChange={(v) => setB({ depth: v })} hint="Standard 4.5 ft" />
          ) : (
            <div />
          )}
        </div>
        <Check label="Include foundation" checked={b.foundation} onChange={(v) => setB({ foundation: v })} />
        <Check label={`Stair room on roof (ममटी, adds ${s.model.mumty} sq ft)`} checked={b.stairRoom} onChange={(v) => setB({ stairRoom: v })} />
      </section>

      <section className="card space-y-4 p-4">
        <h2 className="text-lg">2. Rooms, whole house</h2>
        <div className="grid grid-cols-2 gap-3">
          <Stepper label="Bedrooms" value={b.beds} onChange={(v) => setB({ beds: v })} min={1} />
          <Stepper label="Toilets" value={b.toilets} onChange={(v) => setB({ toilets: v })} min={1} />
          <Stepper label="Kitchens" value={b.kitchens} onChange={(v) => setB({ kitchens: v })} min={1} max={6} />
          <Stepper label="Balcony railing" value={b.balcony} onChange={(v) => setB({ balcony: v })} step={5} max={300} unit="rft" />
        </div>
        <p className="text-sm text-muted">
          A package assumes 2 bedrooms and 2 toilets per floor. More rooms on the same plinth mean more inner walls, doors and fittings.
        </p>
      </section>

      <section className="card p-4">
        <h2 className="mb-2 text-lg">3. Structure (ढांचा)</h2>
        <StructureBox title={false} I={b} onChange={(st) => setB({ structure: st })} onWidth={(w) => setB({ width: w })} />
      </section>

      <section className="card space-y-4 p-4">
        <h2 className="text-lg">4. Package</h2>
        <Segmented label="Package" value={inputs.pkg} onChange={setPkg} options={PACKAGES.map((p, i) => ({ value: i as PackageIndex, label: p }))} />
        <p className="text-sm text-muted">
          Picking a package sets its brands and interiors.{" "}
          <Link href="/packages" className="text-steel underline">
            See what each package gives
          </Link>
          .
        </p>
        <div className="border-t border-line pt-2">
          <span className="block text-sm font-medium">Add or remove</span>
          <Check label="False ceiling" checked={b.falseCeiling} onChange={(v) => setB({ falseCeiling: v })} />
          {b.falseCeiling && (
            <NumField label="False ceiling, share of floor area" suffix="%" value={Math.round(b.ceilingShare * 100)} step={5} max={100} onChange={(v) => setB({ ceilingShare: v / 100 })} />
          )}
          <Check label="Modular kitchen" checked={b.modularKitchen} onChange={(v) => setB({ modularKitchen: v })} />
          <Check label="Wardrobes" checked={b.wardrobes} onChange={(v) => setB({ wardrobes: v })} />
        </div>
      </section>

      <Fold title="5. Outside the house" hint="Boundary wall, gate, borewell, septic tank, registration. Optional.">
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Boundary wall" suffix="rft" value={o.wallLength} step={10} onChange={(v) => setO({ wallLength: v })} />
          <NumField label="Wall height" suffix="ft" value={o.wallHeight} step={0.5} onChange={(v) => setO({ wallHeight: v })} />
          <SelectField label="Gate width" value={o.gateWidth} onChange={(v) => setO({ gateWidth: v })} options={[0, 10, 12, 14, 16].map((w) => ({ value: w, label: w ? `${w} ft` : "No gate" }))} />
          <NumField label="Gate height" suffix="ft" value={o.gateHeight} step={0.5} onChange={(v) => setO({ gateHeight: v })} />
          <NumField label="Borewell depth" suffix="ft" value={o.boreDepth} step={10} onChange={(v) => setO({ boreDepth: v })} />
          <NumField label="Soil filling" suffix="cft" value={o.soilCft} step={100} onChange={(v) => setO({ soilCft: v })} />
          <NumField label="Parking paving" suffix="sq ft" value={o.pavingSqft} step={10} onChange={(v) => setO({ pavingSqft: v })} />
          <NumField label="Map approval fees ₹" value={o.approvalFees} step={1000} onChange={(v) => setO({ approvalFees: v })} />
        </div>
        <Check label="Septic tank and soak pit (सोख्ता)" checked={o.septic} onChange={(v) => setO({ septic: v })} />
        <Check label="Electricity connection" checked={o.connection} onChange={(v) => setO({ connection: v })} />
        <div className="grid grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <NumField label="Property value for registration ₹" value={o.propertyValue} step={100000} onChange={(v) => setO({ propertyValue: v })} hint="Leave 0 to skip" />
          <SelectField
            label="Owner"
            value={o.owner}
            onChange={(v) => setO({ owner: v as OwnerType })}
            options={(Object.keys(STAMP_DUTY) as OwnerType[]).map((k) => ({ value: k, label: STAMP_DUTY[k].label }))}
          />
        </div>
      </Fold>
    </div>
  );
}

/* ------------------------------------------------------------------ changes */

const sign = (v: number) => (Math.round(v) === 0 ? "±₹0" : (v > 0 ? "+" : "−") + "₹" + num(Math.abs(v)));

/** Every way this house differs from the standard house of its package, with the effect on ₹ per sq ft. */
function Changes({ ch, r }: { ch: Changes; r: QuoteResult }) {
  const undo = (c: Change) => actions.setDraft((d) => ({ ...d, inputs: { ...d.inputs, ...c.undo({ pkg: d.inputs.pkg, overrides: d.inputs.overrides, building: d.inputs.building }) } }));
  const undoAll = () =>
    actions.setDraft((d) => ({ ...d, inputs: { ...d.inputs, overrides: {}, building: { ...d.inputs.building, ...ch.std, structure: {} } } }));
  const rest = ch.now - ch.base - ch.changes.reduce((a, c) => a + c.delta, 0);
  return (
    <section className="card p-4" aria-label="Changes from the package">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Your changes from {ch.pkgName}</h2>
        {ch.changes.length > 0 && (
          <button className="text-sm font-semibold text-brick underline" onClick={undoAll}>
            Back to standard {ch.pkgName}
          </button>
        )}
      </div>
      {ch.changes.length === 0 ? (
        <p className="mt-1 text-[15px] text-muted">
          None. This is the standard {ch.pkgName} house: 2 bedrooms and 2 toilets per floor, 10 ft ceiling, {ch.std.foundation ? "4.5 ft foundation, " : ""}
          {ch.pkgName} brands. Change rooms, heights, brands or items and each change shows here with its price.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          <li className="flex justify-between gap-3 py-2 text-[15px]">
            <span className="text-muted">Standard {ch.pkgName}, this size</span>
            <span className="tnum font-semibold">{inr(ch.base)}</span>
          </li>
          {ch.changes.map((c) => (
            <li key={c.key} className="flex items-start justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-semibold">{c.label}</span>
                <span className="block text-sm text-muted">
                  {c.from} → <span className="text-fg">{c.to}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={"tnum font-semibold " + (c.delta > 0.5 ? "text-brick" : c.delta < -0.5 ? "text-ok" : "text-muted")}>{sign(c.delta)}</span>
                <button className="btn btn-sm btn-ghost text-steel" onClick={() => undo(c)} aria-label={`Undo: ${c.label}`}>
                  Undo
                </button>
              </span>
            </li>
          ))}
          {Math.abs(rest) >= 1 && (
            <li className="flex justify-between gap-3 py-2 text-sm text-muted">
              <span>The changes affect each other a little (for example, the extra walls are also taller)</span>
              <span className="tnum">{sign(rest)}</span>
            </li>
          )}
          <li className="flex justify-between gap-3 py-2 text-lg font-bold">
            <span>This house</span>
            <span className="tnum">
              {inr(ch.now)} <span className="text-sm font-normal text-muted">per sq ft</span>
            </span>
          </li>
        </ul>
      )}
      <Outside r={r} />
    </section>
  );
}

/**
 * Outside works, approvals and registration, shown as ₹ per sq ft of the house so the client sees the all-in rate.
 * Each line carries its share of contingency, margin and GST.
 */
function Outside({ r }: { r: QuoteResult }) {
  const o = r.out;
  const B = r.main.bua || 1;
  const load = o.work > 0 ? o.total / o.work : 1;
  const rows = [
    ...o.lines.map((l) => ({ key: l.itemId, label: l.label, amt: l.amount * load })),
    ...(o.approvals ? [{ key: "approvals", label: "Map approval fees", amt: o.approvals }] : []),
    ...(o.registration ? [{ key: "registration", label: "Stamp duty and registration", amt: o.registration }] : []),
  ];
  if (!rows.length) return null;
  return (
    <div className="mt-3 border-t-2 border-line pt-2">
      <span className="block font-semibold">Outside the house and fees</span>
      <span className="block text-sm text-muted">Not in the house rate above. Shown per sq ft of the house so the client sees the all-in rate.</span>
      <ul className="mt-1 divide-y divide-line">
        {rows.map((x) => (
          <li key={x.key} className="flex items-start justify-between gap-3 py-2 text-[15px]">
            <span className="min-w-0">
              {x.label}
              <span className="block text-sm text-muted">{inr(x.amt)}</span>
            </span>
            <span className="tnum shrink-0 font-semibold text-brick">{sign(x.amt / B)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-3 py-2 text-lg font-bold">
          <span>All-in, per sq ft</span>
          <span className="tnum" data-testid="all-in">
            {inr(r.grand / B)} <span className="text-sm font-normal text-muted">per sq ft</span>
          </span>
        </li>
      </ul>
    </div>
  );
}

function Fold({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card">
      <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 p-4 text-left" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted">{hint}</span>
        </span>
        <span className="text-sm font-semibold text-steel">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="space-y-3 border-t border-line p-4">{children}</div>}
    </section>
  );
}

/* ------------------------------------------------------------------ price */

function Price({ s, r, ch }: { s: AppState; r: QuoteResult; ch: Changes }) {
  const b = s.draft.inputs.building;
  const extras = r.out.total + r.out.approvals + r.out.registration;
  return (
    <section id="price" className="card scroll-mt-4 p-5" aria-label="Price">
      <div className="text-muted">
        {FLOOR_LABELS[b.floors - 1]} house, {PACKAGES[s.draft.inputs.pkg]}, {b.foundation ? "with" : "without"} foundation
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="tnum font-display text-4xl text-brick sm:text-5xl" data-testid="rate-per-sqft">
          {inr(r.main.perSqft)}
        </span>
        <span className="text-lg">per sq ft</span>
      </div>
      <p className="mt-1 text-[15px]">
        Standard {ch.pkgName}: <span className="tnum">{inr(ch.base)}</span>
        <span className="text-muted"> (price list ₹{num(ceilTo(ch.base))})</span>
        {ch.changes.length > 0 && (
          <>
            {" "}
            ·{" "}
            <span className={"tnum font-semibold " + (ch.now >= ch.base ? "text-brick" : "text-ok")}>
              {sign(ch.now - ch.base)} from {ch.changes.length} change{ch.changes.length > 1 ? "s" : ""}
            </span>
          </>
        )}
      </p>
      <p className="mt-2 text-lg">
        Total <strong className="tnum">{lakh(r.main.total)}</strong> for {num(r.main.bua)} sq ft. About {r.main.months} months to build.
      </p>
      <p className="mt-1 text-sm text-muted">
        {b.foundation ? `Without foundation it would be ${inr(r.withoutF.perSqft)} per sq ft.` : `With foundation it would be ${inr(r.withF.perSqft)} per sq ft.`} Includes GST.
      </p>
      {extras > 0 && (
        <dl className="mt-4 space-y-1 border-t border-line pt-3">
          <Row label="House" value={inr(r.main.total)} />
          {r.out.total > 0 && <Row label="Outside the house" value={inr(r.out.total)} />}
          {r.out.approvals + r.out.registration > 0 && <Row label="Approval and registration fees" value={inr(r.out.approvals + r.out.registration)} />}
          <Row label="Total for the client" value={lakh(r.grand)} strong />
          <Row label="All-in, per sq ft of the house" value={inr(r.grand / (r.main.bua || 1))} />
        </dl>
      )}
      <Actions s={s} r={r} />
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={"flex justify-between gap-3 " + (strong ? "pt-1 text-lg font-bold" : "")}>
      <dt>{label}</dt>
      <dd className="tnum">{value}</dd>
    </div>
  );
}

function Actions({ s, r }: { s: AppState; r: QuoteResult }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Client>(emptyClient());
  const [busy, setBusy] = useState(false);
  const savedId = s.draft.savedId;
  const doSave = (asNew: boolean) => {
    actions.saveQuote(form, { perSqft: r.main.perSqft, total: r.main.total, bua: r.main.bua, outsideTotal: r.out.total, grandTotal: r.grand }, asNew);
    setOpen(false);
    toast(asNew || !savedId ? "Quote saved" : "Quote updated");
  };
  const copy = async () => {
    const text = summaryText(s, r);
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied. Paste it in WhatsApp.");
    } catch {
      download("quote-summary.txt", text);
      toast("Could not copy, so it was downloaded");
    }
  };
  return (
    <div className="no-print mt-4 flex flex-wrap gap-2">
      <button
        className="btn btn-primary flex-1 sm:flex-none"
        onClick={() => {
          setForm({ ...s.draft.client });
          setOpen(true);
        }}
      >
        {savedId ? "Save changes" : "Save"}
      </button>
      <button className="btn flex-1 sm:flex-none" onClick={copy}>
        Copy for WhatsApp
      </button>
      <button
        className="btn flex-1 sm:flex-none"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await quotePdf(s, r);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Making PDF…" : "PDF"}
      </button>
      <button className="btn btn-ghost flex-1 text-muted sm:flex-none" onClick={() => download(`boq-${fileSafe(s.draft.client.name || "quote")}.csv`, boqCsv(s, r), "text/csv")}>
        Excel (CSV)
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Save quote">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            doSave(false);
          }}
        >
          <TextField label="Client name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          <TextField label="Phone" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <TextField label="Site address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
          <TextField label="Notes" multiline value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="btn btn-primary flex-1">
              {savedId ? "Update" : "Save"}
            </button>
            {savedId && (
              <button type="button" className="btn flex-1" onClick={() => doSave(true)}>
                Save as a new quote
              </button>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ outside and fees */

/** Outside works, approvals and registration, and the total the client pays. Shown only when there are any. */
function Extras({ s, r }: { s: AppState; r: QuoteResult }) {
  const o = r.out;
  if (o.total + o.approvals + o.registration <= 0) return null;
  const rows: { label: string; note?: string; qty?: string; rate?: string; amt: number; kind?: string }[] = [
    { label: "House, roof to roof", note: `${num(r.main.bua)} sq ft × ${inr(r.main.perSqft)}`, amt: r.main.total, kind: "sub" },
    ...o.lines.map((l) => ({ label: l.label, note: optionLabel(s.catalogue, l.itemId, l.optionId), qty: `${qtyFmt(l.qty)} ${l.unit}`, rate: rateFmt(l.rate), amt: l.amount })),
    ...(o.lines.length ? [{ label: "Contingency, margin and GST on outside works", amt: o.total - o.work }] : []),
    ...(o.approvals ? [{ label: "Map approval fees", amt: o.approvals }] : []),
    ...(o.registration ? [{ label: "Stamp duty and registration", note: `On ${inr(o.propertyValue)}`, amt: o.registration }] : []),
    { label: "Total for the client", amt: r.grand, kind: "tot" },
  ];
  return (
    <section className="mt-8">
      <h2 className="text-lg">Outside the house and fees</h2>
      <p className="mb-2 text-sm text-muted">Only what the client asked for under “Outside the house”.</p>
      <div className="xl-wrap">
        <table className="xl">
          <thead>
            <tr>
              <th className="stick0">Item</th>
              <th className="m-hide">Brand / type</th>
              <th className="r">How much</th>
              <th className="r m-hide">Rate ₹</th>
              <th className="r">Amount ₹</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={i} className={x.kind ?? ""}>
                <th scope="row" className="stick0 item">
                  {x.label}
                  {x.note && <span className="m-only small">{x.note}</span>}
                </th>
                <td className="m-hide why">{x.note ?? ""}</td>
                <td className="r">
                  {x.qty ?? ""}
                  {x.rate && <span className="m-only small">× {x.rate}</span>}
                </td>
                <td className="r m-hide">{x.rate ?? ""}</td>
                <td className="r font-semibold">{inr(x.amt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** On phones the price stays in view at the bottom while the inputs are changed. */
function PriceBar({ r, ch }: { r: QuoteResult; ch: Changes }) {
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 py-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="tnum font-display text-2xl text-brick">{inr(r.main.perSqft)}</span> <span className="text-sm">per sq ft</span>
          <span className="block text-sm text-muted">
            {ch.pkgName} {inr(ch.base)}
            {ch.changes.length > 0 ? ` ${sign(ch.now - ch.base)}` : ""} · {r.grand > r.main.total ? `client total ${lakh(r.grand)}` : `house ${lakh(r.main.total)}`}
          </span>
        </div>
        <button className="btn btn-sm" onClick={() => document.getElementById("price")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          See price
        </button>
      </div>
    </div>
  );
}
