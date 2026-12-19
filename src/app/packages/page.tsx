"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, NumField, SelectField, Stepper } from "@/components/ui";
import { actions, orderedItems, usePriced, useHydrated } from "@/lib/store";
import { addons, calc, ceilTo, FLOOR_LABELS, PACKAGES, referenceHouse, slabTable, STD_HEIGHT } from "@/lib/pricing";
import { rateCardPdf } from "@/lib/exporters";
import { BuildUp, ItemSheet } from "@/components/Sheets";
import { StructureBox } from "@/components/StructureBox";
import { PlanDrawing } from "@/components/PlanDrawing";
import type { Structure } from "@/lib/structure";
import { inr, num } from "@/lib/format";
import type { BuildingInputs, CalcResult, Model, OutsideInputs, PackageIndex } from "@/lib/types";

const PKG_NOTE = [
  "Good local brands that do the job. No false ceiling or modular kitchen.",
  "Known brands most clients ask for.",
  "Top brands, plus false ceiling and modular kitchen.",
  "Best brands, plus wardrobes and more false ceiling.",
];

const OUTSIDE_NONE: OutsideInputs = {
  wallLength: 0,
  wallHeight: 5,
  gateWidth: 0,
  gateHeight: 6,
  boreDepth: 0,
  soilCft: 0,
  pavingSqft: 0,
  approvalFees: 0,
  septic: false,
  connection: false,
  propertyValue: 0,
  owner: "male",
};

type Rooms = {
  beds: number;
  toilets: number;
  kitchens: number;
  balcony: number;
};

export default function Packages() {
  const s = usePriced();
  const hydrated = useHydrated();
  const router = useRouter();
  const admin = s.profile.role === "admin";
  const [pkg, setPkg] = useState<PackageIndex>(0);
  const [plinth, setPlinth] = useState(1200);
  const [floors, setFloors] = useState(2);
  const [withF, setWithF] = useState(true);
  const [depth, setDepth] = useState(4.5);
  const [height, setHeight] = useState(STD_HEIGHT);
  // Rooms start at the standard for the floors (2 bedrooms and 2 toilets per floor); any one can be changed.
  const [rooms, setRooms] = useState<Partial<Rooms>>({});
  // Structure starts at the standard for the floors; picking other floors goes back to that standard.
  const [struct, setStruct] = useState<Partial<Structure>>({});
  const [width, setWidth] = useState<number | undefined>();
  // Outside works the client wants: shown as an all-in rate on each package.
  const [out, setOut] = useState({ wall: 0, gate: 0, bore: 0, septic: false });
  const [busy, setBusy] = useState(false);

  const P = Math.max(100, plinth);
  const std = referenceHouse(P, floors, 0, withF);
  const R: Rooms = {
    beds: rooms.beds ?? std.beds,
    toilets: rooms.toilets ?? std.toilets,
    kitchens: rooms.kitchens ?? std.kitchens,
    balcony: rooms.balcony ?? std.balcony,
  };
  // Four quick calculations, one per package, for the house as set above.
  const houses = PACKAGES.map((_, p) => ({
    ...referenceHouse(P, floors, p as PackageIndex, withF),
    depth: Math.max(1, depth),
    height,
    ...R,
    width,
    structure: struct,
  }));
  const results = houses.map((h, p) => calc(h, p as PackageIndex, {}, s.catalogue, s.model));
  const O: OutsideInputs = {
    ...OUTSIDE_NONE,
    wallLength: Math.max(0, out.wall),
    gateWidth: out.gate,
    boreDepth: Math.max(0, out.bore),
    septic: out.septic,
  };
  const outs = PACKAGES.map((_, p) => addons(O, p as PackageIndex, {}, s.catalogue, s.model));
  const allIn = (p: number) => (results[p].total + outs[p].total) / (results[p].bua || 1);
  const t = useMemo(() => slabTable(P, s.catalogue, s.model, withF), [P, s.catalogue, s.model, withF]);
  const r = results[pkg];
  const I = houses[pkg];
  const name = PACKAGES[pkg];
  const roomsChanged = Object.keys(rooms).length > 0;

  const toQuote = () => {
    actions.newQuote();
    actions.setDraft((d) => ({
      ...d,
      inputs: { ...d.inputs, pkg, overrides: {}, building: { ...houses[pkg] }, outside: { ...d.inputs.outside, ...O } },
    }));
    router.push("/quote");
  };

  return (
    <div className={hydrated ? "" : "opacity-0"}>
      <div className="mb-3">
        <h1 className="text-2xl">Step 2. Make packages</h1>
        <p className="text-sm text-muted">
          What each package gives, how much of it, and how that adds up to the price per sq ft. Change the house below (size, rooms, heights) and every package
          price follows.
        </p>
      </div>

      {/* The four packages, cheapest first. Pick one to see everything in it. */}
      <div role="tablist" aria-label="Package" className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {PACKAGES.map((p, i) => {
          const on = i === pkg;
          return (
            <button
              key={p}
              role="tab"
              aria-selected={on}
              onClick={() => setPkg(i as PackageIndex)}
              className={
                "rounded-xl border-2 p-3 text-left transition-colors " + (on ? "border-brick bg-brick-soft" : "border-line bg-white hover:border-steel")
              }
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{p}</span>
                <span className="tnum font-display text-xl text-brick sm:text-2xl" data-testid={`pkg-${i}`}>
                  {inr(results[i].perSqft)}
                </span>
              </span>
              <span className="block text-xs text-muted">per sq ft · price list ₹{num(ceilTo(results[i].perSqft))}</span>
              {outs[i].total > 0 && (
                <span className="mt-0.5 block text-sm">
                  All-in with outside works{" "}
                  <strong className="tnum" data-testid={`allin-${i}`}>
                    {inr(allIn(i))}
                  </strong>
                </span>
              )}
              <span className="mt-1 hidden text-sm sm:block">{PKG_NOTE[i]}</span>
            </button>
          );
        })}
      </div>

      <section className="card mb-6 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg">The house</h2>
            <p className="text-sm text-muted">Starts as the standard house. Ask the client and change anything; all four prices move.</p>
          </div>
          <button className="btn btn-primary" onClick={toQuote}>
            Price this house for a client →
          </button>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <div className="min-w-0">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <NumField label="Plinth area per floor" suffix="sq ft" value={plinth} step={50} min={100} onChange={setPlinth} />
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Floors</span>
                <select
                  className="inp"
                  value={floors}
                  onChange={(e) => {
                    setFloors(Number(e.target.value));
                    setStruct({});
                  }}
                >
                  {FLOOR_LABELS.map((f, i) => (
                    <option key={f} value={i + 1}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <NumField label="Ceiling height" suffix="ft" value={height} step={0.5} min={8} max={15} onChange={setHeight} hint="8 to 15 ft" />
              {withF ? <NumField label="Foundation depth" suffix="ft" value={depth} step={0.5} min={2} max={12} onChange={setDepth} /> : <div />}
              <Check label="With foundation" checked={withF} onChange={setWithF} className="col-span-2 self-end sm:col-span-1" />
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">Rooms, whole house</span>
                {roomsChanged ? (
                  <button className="text-sm font-semibold text-brick underline" onClick={() => setRooms({})}>
                    Back to standard: {std.beds} bedrooms, {std.toilets} toilets, {std.kitchens} kitchen{std.kitchens > 1 ? "s" : ""}
                  </button>
                ) : (
                  <span className="text-sm text-muted">Standard: 2 bedrooms and 2 toilets per floor</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stepper label="Bedrooms" value={R.beds} min={1} onChange={(v) => setRooms({ ...rooms, beds: v })} />
                <Stepper label="Toilets" value={R.toilets} min={1} onChange={(v) => setRooms({ ...rooms, toilets: v })} />
                <Stepper label="Kitchens" value={R.kitchens} min={1} max={6} onChange={(v) => setRooms({ ...rooms, kitchens: v })} />
                <Stepper label="Balcony railing" value={R.balcony} step={5} max={300} unit="rft" onChange={(v) => setRooms({ ...rooms, balcony: v })} />
              </div>
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">Outside the house (optional)</span>
                <span className="text-sm text-muted">Priced on top of the house; the packages show the all-in rate</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <NumField
                  label="Boundary wall (चहारदीवारी)"
                  suffix="rft"
                  value={out.wall}
                  step={10}
                  onChange={(v) => setOut({ ...out, wall: v })}
                  hint="5 ft high"
                />
                <SelectField
                  label="Gate"
                  value={out.gate}
                  onChange={(v) => setOut({ ...out, gate: v })}
                  options={[0, 10, 12, 14, 16].map((w) => ({ value: w, label: w ? `${w} ft wide` : "No gate" }))}
                />
                <NumField label="Borewell (बोरिंग)" suffix="ft" value={out.bore} step={10} onChange={(v) => setOut({ ...out, bore: v })} hint="0 = none" />
                <Check label="Septic tank (सोख्ता)" checked={out.septic} onChange={(v) => setOut({ ...out, septic: v })} className="self-start sm:mt-6" />
              </div>
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <StructureBox I={I} onChange={setStruct} onWidth={setWidth} wide />
            </div>
          </div>
          <PlanDrawing I={I} className="self-start lg:sticky lg:top-[calc(var(--hdr-now,0px)+12px)]" />
        </div>
        <HouseFacts I={I} r={r} K={s.model} />
      </section>

      <BuildUp
        title={`How we get to ${inr(r.perSqft)} per sq ft for ${name}`}
        sub={`Read from the top. The last line rounds it up to the next ₹50 for the price list.`}
        r={r}
        K={s.model}
        priceLabel={`${name} on the price list`}
      />

      <h2 className="mt-8 text-lg">What the {name} package gives, item by item</h2>
      <p className="mb-2 text-sm text-muted">
        For the house above. Amount = how much × rate. Rates come from{" "}
        <Link href="/prices" className="text-steel underline">
          Find prices
        </Link>
        : the shop price once the team has one (green), our estimate until then.
        {admin
          ? ` Changing a brand here changes the ${name} package for every quote; the price above moves straight away. To change it for one client only, use Price a house.`
          : ""}
      </p>
      <ItemSheet
        s={s}
        r={r}
        I={I}
        choose={
          admin
            ? {
                label: name,
                onPick: (itemId, optionId) => actions.setPackageDefault(itemId, pkg, optionId),
              }
            : undefined
        }
        notIn={{
          title: `Not in ${name}`,
          rows: orderedItems(s.catalogue)
            .filter((it) => !it.ref && it.group !== "Outside" && !r.lines.some((l) => l.itemId === it.id))
            .map((it) => {
              const where = PACKAGES.filter((_, p) => results[p].lines.some((l) => l.itemId === it.id));
              return {
                id: it.id,
                name: it.name,
                note: where.length ? `Comes with ${where.join(", ")}. Can be added to any quote.` : "Not in this house.",
              };
            }),
        }}
      />

      {/* Price list by floors */}
      <section className="mt-10 mb-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg">Price list by floors</h2>
            <p className="text-sm text-muted">
              ₹ per sq ft for {num(P)} sq ft plinth, {withF ? "with" : "without"} foundation, rounded up to the next ₹50. Share this with clients.
            </p>
          </div>
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await rateCardPdf(s, t, P);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Making PDF…" : "Download price list PDF"}
          </button>
        </div>
        <div className="xl-wrap">
          <table className="xl floors">
            <thead>
              <tr>
                <th className="stick0">Package</th>
                {FLOOR_LABELS.map((f) => (
                  <th key={f} className="r">
                    {f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((row, p) => (
                <tr key={p} className={p === pkg ? "pick" : ""}>
                  <th scope="row" className="stick0 item font-semibold">
                    {PACKAGES[p]}
                  </th>
                  {row.map((v, i) => (
                    <td key={i} className="r font-semibold">
                      <span className="m-hide">₹</span>
                      {num(v)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="sub">
                <th scope="row" className="stick0 item">
                  Foundation adds (Standard)
                </th>
                {t.foundationAdds[1].map((v, i) => (
                  <td key={i} className="r">
                    <span className="m-hide">₹</span>
                    {num(v)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">Each column assumes 2 bedrooms and 2 toilets per floor, a stair room and a 4.5 ft deep foundation.</p>
      </section>
    </div>
  );
}

/** The house we price, in plain words. */
function HouseFacts({ I, r, K }: { I: BuildingInputs; r: CalcResult; K: Model }) {
  return (
    <ul className="mt-4 grid gap-x-8 gap-y-1.5 border-t border-line pt-4 text-[15px] md:grid-cols-2">
      <li>
        <strong>Built-up area {num(r.bua)} sq ft:</strong> {num(I.plinth)} sq ft × {I.floors} floor{I.floors > 1 ? "s" : ""}
        {I.stairRoom ? ` + ${num(K.mumty)} sq ft stair room (ममटी)` : ""}. The price per sq ft is on this area.
      </li>
      <li>
        {I.foundation ? (
          <>
            <strong>Foundation (नींव) {I.depth} ft deep:</strong> digging, PCC, RCC footings and plinth beams. The plinth is filled {K.fillH} ft high (भराई) and
            treated for termites.
          </>
        ) : (
          <>
            <strong>No foundation:</strong> the client has it already, so it is left out.
          </>
        )}
      </li>
      <li>
        <strong>Structure:</strong> RCC columns, beams and slabs. 9″ outer walls and 4½″ inner walls in brick, {I.height} ft ceiling (छत की ऊंचाई). Plaster
        inside and out.
      </li>
      <li>
        <strong>Time:</strong> about {r.months} months, with one site supervisor.
      </li>
      <li className="md:col-span-2">
        <strong>Not in the house rate:</strong> boundary wall, gate, bore, septic tank, electricity connection, registration. Set them under “Outside the house”
        to see the all-in rate, or add them on the quote.
      </li>
    </ul>
  );
}
