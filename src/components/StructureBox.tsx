"use client";
import { useState } from "react";
import { FLOOR_LABELS, STD_HEIGHT } from "@/lib/pricing";
import { BAR_DIAS, frame, frontWidth, standardStructure, STRUCTURE_FIELDS, type Structure } from "@/lib/structure";
import { ftIn } from "@/lib/plan";
import type { BuildingInputs } from "@/lib/types";
import { num } from "@/lib/format";

type Key = keyof Structure;

/**
 * The RCC frame: grid, columns, beams, slab, footings, plinth beam.
 * Starts at the standard for the number of floors; any size can be changed either way.
 * Changed values are shown in red with the standard next to them.
 */
export function StructureBox({
  I,
  onChange,
  onWidth,
  wide,
  title = true,
}: {
  I: BuildingInputs;
  onChange: (s: Partial<Structure>) => void;
  onWidth: (w: number | undefined) => void;
  /** Two columns of rows (packages page); one column on the narrow quote form. */
  wide?: boolean;
  /** Show the "Structure (ढांचा)" heading (the quote form has its own). */
  title?: boolean;
}) {
  const N = Math.max(1, Math.round(I.floors));
  const std = standardStructure(N);
  const v = I.structure ?? {};
  const S: Structure = { ...std, ...v };
  const H = I.height > 0 ? I.height : STD_HEIGHT;
  const fi = { plinth: Math.max(100, I.plinth), width: I.width, floors: N, height: H, foundation: I.foundation, depth: I.depth };
  const f = frame(fi, S);
  const changed = Object.keys(v).filter((k) => v[k as Key] !== undefined && v[k as Key] !== std[k as Key]).length;

  const set = (k: Key, x: number) => {
    const next = { ...v, [k]: x };
    if (x === std[k]) delete next[k];
    onChange(next);
  };
  const n = (k: Key) => <Mini k={k} value={S[k]} std={std[k]} onChange={(x) => set(k, x)} />;
  const bar = (k: Key) => <Dia k={k} value={S[k]} std={std[k]} onChange={(x) => set(k, x)} />;

  const rows: { part: string; size: React.ReactNode; steel: React.ReactNode; hide?: boolean }[] = [
    {
      part: "Columns (कॉलम)",
      size: (
        <>
          {n("colB")} × {n("colD")} in
        </>
      ),
      steel: (
        <>
          {n("colBars")} bars of {bar("colDia")}, 8 mm rings @ 6″
        </>
      ),
    },
    {
      part: "Beams (बीम)",
      size: (
        <>
          {n("beamB")} × {n("beamD")} in
        </>
      ),
      steel: (
        <>
          {n("beamBars")} bars of {bar("beamDia")}, 8 mm rings @ 6″
        </>
      ),
    },
    {
      part: "Roof slab (लिंटर)",
      size: <>{n("slabT")} in thick</>,
      steel: (
        <>
          {bar("slabDia")} @ {n("slabSpacing")}″ both ways
        </>
      ),
    },
    {
      part: "Footings (फुटिंग)",
      size: (
        <>
          {n("footL")} × {n("footW")} ft × {n("footT")} in
        </>
      ),
      steel: <>{bar("footDia")} mesh @ 6″ both ways</>,
      hide: !I.foundation,
    },
    {
      part: "Plinth beam",
      size: (
        <>
          {n("plinthB")} × {n("plinthD")} in
        </>
      ),
      steel: <>4 bars of 12 mm, 8 mm rings @ 6″</>,
      hide: !I.foundation,
    },
  ];

  const concrete = f.concreteUp + f.concreteDown;
  const steel = f.steelUp + f.steelDown;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        {title && <span className="font-semibold">Structure (ढांचा)</span>}
        {changed > 0 ? (
          <button className="text-sm font-semibold text-brick underline" onClick={() => onChange({})}>
            Back to standard for {FLOOR_LABELS[N - 1]}
          </button>
        ) : (
          <span className="text-sm text-muted">Standard for {FLOOR_LABELS[N - 1]}, as built around Deoria and Gorakhpur</span>
        )}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
        <span className="inline-flex items-center gap-1.5">
          Front width
          <Mini
            k="width"
            label="Front width"
            value={f.W}
            std={frontWidth(fi.plinth)}
            step={1}
            min={10}
            max={Math.round(fi.plinth / 10)}
            onChange={(x) => onWidth(x === frontWidth(fi.plinth) ? undefined : x)}
          />
          ft
          <span className="text-muted">× {ftIn(f.L)} deep</span>
        </span>
        <span className="inline-flex items-center gap-1.5">Columns about {n("span")} ft apart</span>
      </div>

      <div>
        {rows
          .filter((r) => !r.hide)
          .map((r) => (
            <div key={r.part} className={"border-t border-line py-2 " + (wide ? "sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-center sm:gap-3" : "")}>
              <span className="block text-sm font-semibold">{r.part}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[15px] sm:mt-0">
                <span className="inline-flex items-center gap-1.5">{r.size}</span>
                {wide && (
                  <span className="mx-1 hidden text-line sm:inline" aria-hidden>
                    |
                  </span>
                )}
                <span className={"inline-flex flex-wrap items-center gap-1.5 text-sm text-muted " + (wide ? "basis-full sm:basis-auto" : "basis-full")}>
                  {r.steel}
                </span>
              </span>
            </div>
          ))}
      </div>

      <p className="mt-2 border-t border-line pt-2 text-sm">
        <strong>
          {f.columns} columns ({f.nW} × {f.nL})
        </strong>
        , beams {num(Math.round(f.beamLen))} rft a floor. Frame{I.foundation ? " with footings" : ""}: about {num(Math.round(concrete * 10) / 10)} m³ concrete
        and {num(Math.round(steel / 10) / 100)} t steel.{" "}
        <span className="text-muted">Changing a size changes only the concrete and steel for it; the price moves by that.</span>
      </p>
      <p className="mt-1 text-xs text-muted">The minimum we build to. A structural engineer checks the final design.</p>
    </div>
  );
}

/** Small number box. Red when it differs from the standard, with the standard shown below. */
function Mini({
  k,
  value,
  std,
  onChange,
  label,
  step,
  min,
  max,
}: {
  k: Key | "width";
  value: number;
  std: number;
  onChange: (v: number) => void;
  label?: string;
  step?: number;
  min?: number;
  max?: number;
}) {
  const fld = STRUCTURE_FIELDS.find((x) => x.key === k);
  const lo = min ?? fld?.min ?? 0;
  const hi = max ?? fld?.max ?? 999;
  const [txt, setTxt] = useState<string | null>(null);
  const off = value !== std;
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label ?? fld?.label}
      title={off ? `Standard: ${std}` : (label ?? fld?.label)}
      className={
        "tnum h-9 w-[4.2rem] rounded-md border px-1.5 text-right text-[15px] font-semibold " +
        (off ? "border-brick bg-brick-soft text-brick" : "border-line bg-white text-fg")
      }
      value={txt ?? String(value)}
      step={step ?? fld?.step ?? 1}
      min={lo}
      max={hi}
      onFocus={(e) => {
        setTxt(String(value));
        e.currentTarget.select();
      }}
      onBlur={() => setTxt(null)}
      onChange={(e) => {
        setTxt(e.target.value);
        const x = parseFloat(e.target.value);
        if (Number.isFinite(x) && x >= lo && x <= hi) onChange(x);
      }}
    />
  );
}

/** Bar size, 8 to 25 mm. */
function Dia({ k, value, std, onChange }: { k: Key; value: number; std: number; onChange: (v: number) => void }) {
  const fld = STRUCTURE_FIELDS.find((x) => x.key === k);
  const off = value !== std;
  return (
    <select
      aria-label={fld?.label}
      title={off ? `Standard: ${std} mm` : fld?.label}
      className={"h-9 rounded-md border px-1 text-[15px] font-semibold " + (off ? "border-brick bg-brick-soft text-brick" : "border-line bg-white text-fg")}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {BAR_DIAS.filter((d) => d >= (fld?.min ?? 8) && d <= (fld?.max ?? 25)).map((d) => (
        <option key={d} value={d}>
          {d} mm
        </option>
      ))}
    </select>
  );
}
