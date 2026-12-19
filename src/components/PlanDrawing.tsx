"use client";
import { useState } from "react";
import { STD_HEIGHT } from "@/lib/pricing";
import { frame, gridLines, standardStructure, type Structure } from "@/lib/structure";
import { ftIn, isTight, planFloor, planRoof, roomsByFloor, type PlanRoom, type RoomKind } from "@/lib/plan";
import type { BuildingInputs } from "@/lib/types";

const FILL: Record<RoomKind, string> = {
  living: "#fdf6e3",
  family: "#fdf6e3",
  dining: "#fdf6e3",
  kitchen: "#fdeee6",
  bed: "#eef4f7",
  toilet: "#e8f3ee",
  stair: "#f1f0ee",
  passage: "#ffffff",
  terrace: "#f7f7f5",
};

const FLOOR_SHORT = ["Ground", "1st", "2nd", "3rd", "4th"];
const FLOOR_NAME = ["Ground floor", "First floor", "Second floor", "Third floor", "Fourth floor"];

/**
 * Schematic plan of the house: outline, column grid at true size, beams, rooms and sizes.
 * One floor at a time, plus the footing plan and the roof.
 */
export function PlanDrawing({ I, className = "" }: { I: BuildingInputs; className?: string }) {
  const N = Math.max(1, Math.round(I.floors));
  const S: Structure = { ...standardStructure(N), ...I.structure };
  const H = I.height > 0 ? I.height : STD_HEIGHT;
  const f = frame({ plinth: Math.max(100, I.plinth), width: I.width, floors: N, height: H, foundation: I.foundation, depth: I.depth }, S);
  const { xs, ys } = gridLines(f);
  const { W, L } = f;
  const views = [...(I.foundation ? ["fnd"] : []), ...Array.from({ length: N }, (_, i) => String(i)), ...(I.stairRoom ? ["roof"] : [])];
  const [pick, setPick] = useState("0");
  const view = views.includes(pick) ? pick : "0";
  const counts = roomsByFloor({ beds: I.beds, toilets: I.toilets, kitchens: I.kitchens }, N);
  const fl = Number(view);
  const rooms: PlanRoom[] = view === "fnd" ? [] : view === "roof" ? planRoof(W, L, xs, ys) : planFloor(W, L, fl, counts[fl], xs, ys);

  const tight = view !== "fnd" && view !== "roof" && isTight(rooms, counts[fl]);

  // Drawing units are feet. Front of the house (road side) is at the bottom.
  const fs = Math.min(2.2, Math.max(0.9, Math.max(W, L) / 34));
  const m = { l: fs * 4.4, r: fs * 1.5, t: fs * 2.2, b: fs * 6.6 };
  const Y = (y: number) => L - y;
  const colW = S.colB / 12;
  const colD = S.colD / 12;
  const clampC = (v: number, size: number, max: number) => Math.min(max - size / 2, Math.max(size / 2, v));
  const beamW = S.beamB / 12;
  const balcony = view !== "fnd" && view !== "roof" && fl > 0 && I.balcony > 0;
  const balD = 3.5;

  const label = view === "fnd" ? "Footing plan (नींव)" : view === "roof" ? "Roof (छत)" : FLOOR_NAME[fl];
  const sub =
    view === "fnd"
      ? `${f.columns} footings ${ftIn(S.footL)} × ${ftIn(S.footW)} × ${S.footT}″, plinth beams ${S.plinthB}″ × ${S.plinthD}″`
      : view === "roof"
        ? "Stair room (ममटी) over the stairs, the rest open"
        : `${counts[fl].beds} bedroom${counts[fl].beds === 1 ? "" : "s"}, ${counts[fl].toilets} toilet${counts[fl].toilets === 1 ? "" : "s"}${counts[fl].kitchens ? `, ${counts[fl].kitchens} kitchen` : ""}`;

  return (
    <figure className={"card p-3 " + className} aria-label="Plan drawing">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="min-w-0">
          <span className="block font-semibold">{label}</span>
          <span className="block text-sm text-muted">{sub}</span>
          {tight && <span className="block text-sm font-semibold text-brick">Too many rooms for this plinth: the drawing squeezes them. Check the room count.</span>}
        </figcaption>
        <div role="tablist" aria-label="Floor" className="flex flex-wrap gap-1">
          {views.map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={v === view}
              onClick={() => setPick(v)}
              className={
                "min-h-9 rounded-md border px-2.5 text-sm font-semibold " +
                (v === view ? "border-steel bg-steel text-white" : "border-line bg-white text-steel hover:bg-bg2")
              }
            >
              {v === "fnd" ? "Footings" : v === "roof" ? "Roof" : FLOOR_SHORT[Number(v)]}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox={`${-m.l} ${-m.t} ${W + m.l + m.r} ${L + m.t + m.b + (balcony ? balD : 0)}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${label}: ${ftIn(W)} wide, ${ftIn(L)} deep, ${f.nW} × ${f.nL} columns`}
        style={{ maxHeight: "70vh" }}
      >
        <defs>
          <pattern id="hatch" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="1" stroke="#c9c4bd" strokeWidth="0.15" />
          </pattern>
        </defs>

        {/* Rooms */}
        {rooms.map((r, i) => (
          <g key={i}>
            <rect x={r.x} y={Y(r.y + r.h)} width={r.w} height={r.h} fill={FILL[r.kind]} stroke="#55514c" strokeWidth={0.375} />
            {r.kind === "stair" && <Stairs r={r} Y={Y} />}
          </g>
        ))}

        {/* Footing plan: footings at each column, plinth beams along the grid */}
        {view === "fnd" && (
          <>
            <rect x={0} y={0} width={W} height={L} fill="url(#hatch)" stroke="#8a857e" strokeWidth={0.2} strokeDasharray="1 0.6" />
            {xs.map((x, i) => (
              <line
                key={"pbx" + i}
                x1={clampC(x, S.plinthB / 12, W)}
                y1={0}
                x2={clampC(x, S.plinthB / 12, W)}
                y2={L}
                stroke="#1f4e63"
                strokeWidth={S.plinthB / 12}
                opacity={0.55}
              />
            ))}
            {ys.map((y, j) => (
              <line
                key={"pby" + j}
                x1={0}
                y1={Y(clampC(y, S.plinthB / 12, L))}
                x2={W}
                y2={Y(clampC(y, S.plinthB / 12, L))}
                stroke="#1f4e63"
                strokeWidth={S.plinthB / 12}
                opacity={0.55}
              />
            ))}
            {xs.map((x) =>
              ys.map((y) => (
                <rect
                  key={`f${x}-${y}`}
                  x={clampC(x, S.footW, W) - S.footW / 2}
                  y={Y(clampC(y, S.footL, L)) - S.footL / 2}
                  width={S.footW}
                  height={S.footL}
                  fill="#efe9df"
                  stroke="#55514c"
                  strokeWidth={0.18}
                />
              )),
            )}
          </>
        )}

        {/* Beams: dashed along every grid line */}
        {view !== "fnd" && view !== "roof" && (
          <g stroke="#1f4e63" strokeDasharray="1.2 0.8" opacity={0.6} strokeWidth={Math.max(0.2, beamW * 0.35)}>
            {xs.map((x, i) => (
              <line key={"bx" + i} x1={clampC(x, beamW, W)} y1={0} x2={clampC(x, beamW, W)} y2={L} />
            ))}
            {ys.map((y, j) => (
              <line key={"by" + j} x1={0} y1={Y(clampC(y, beamW, L))} x2={W} y2={Y(clampC(y, beamW, L))} />
            ))}
          </g>
        )}

        {/* Outer walls (9″) */}
        <rect x={0} y={0} width={W} height={L} fill="none" stroke="#1a1a1a" strokeWidth={view === "fnd" ? 0 : 0.75} />

        {/* Balcony over the front on upper floors */}
        {balcony && (
          <g>
            <rect x={W * 0.08} y={L} width={W * 0.55} height={balD} fill="none" stroke="#55514c" strokeWidth={0.2} strokeDasharray="0.8 0.5" />
            <text x={W * 0.08 + (W * 0.55) / 2} y={L + balD / 2 + fs * 0.35} fontSize={fs * 0.85} textAnchor="middle" fill="#5d6166">
              Balcony (छज्जा)
            </text>
          </g>
        )}

        {/* Columns at true size */}
        {xs.map((x) =>
          ys.map((y) => (
            <rect key={`c${x}-${y}`} x={clampC(x, colW, W) - colW / 2} y={Y(clampC(y, colD, L)) - colD / 2} width={colW} height={colD} fill="#1a1a1a" />
          )),
        )}

        {/* Room names and sizes, on top of the beams */}
        {rooms.map((r, i) => {
          const at = r.label ?? r;
          const small = at.w < 6 || at.h < 5;
          const rfs = Math.min(fs, at.w / 5.2, at.h / 2.6);
          return (
            <g key={i}>
              {r.kind !== "stair" && (
                <>
                  <text
                    x={at.x + at.w / 2}
                    y={Y(at.y + at.h / 2) - (small ? 0 : rfs * 0.15)}
                    fontSize={rfs}
                    textAnchor="middle"
                    fill="#1a1a1a"
                    fontWeight={600}
                    paintOrder="stroke"
                    stroke={FILL[r.kind]}
                    strokeWidth={rfs * 0.4}
                  >
                    {r.name}
                  </text>
                  {!small && !r.label && (
                    <text
                      x={r.x + r.w / 2}
                      y={Y(r.y + r.h / 2) + rfs * 1.05}
                      fontSize={rfs * 0.85}
                      textAnchor="middle"
                      fill="#5d6166"
                      paintOrder="stroke"
                      stroke={FILL[r.kind]}
                      strokeWidth={rfs * 0.35}
                    >
                      {ftIn(r.w)} × {ftIn(r.h)}
                    </text>
                  )}
                </>
              )}
              {r.kind === "stair" && (
                <text
                  x={r.x + r.w / 2}
                  y={Y(r.y + r.h / 2)}
                  fontSize={Math.min(fs, r.w / 4.5)}
                  textAnchor="middle"
                  fill="#1a1a1a"
                  fontWeight={600}
                  paintOrder="stroke"
                  stroke="#f1f0ee"
                  strokeWidth={0.4}
                >
                  {r.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Dimensions: bays across the bottom, total below; bays up the left, total outside */}
        <Dims a={xs.map((x) => x)} at={L + (balcony ? balD : 0) + fs * 1.9} fs={fs} horizontal total={W} totalAt={L + (balcony ? balD : 0) + fs * 3.7} />
        <Dims a={ys.map((y) => Y(y))} at={-fs * 1.4} fs={fs} total={L} totalAt={-fs * 3.4} />
        <text x={W / 2} y={L + (balcony ? balD : 0) + fs * 5.7} fontSize={fs * 0.9} textAnchor="middle" fill="#5d6166" letterSpacing={0.1}>
          FRONT / ROAD (सड़क)
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Key swatch={<span className="inline-block size-3 bg-[#1a1a1a]" />} text={`Column ${S.colB}″ × ${S.colD}″ (${f.columns})`} />
        {view === "fnd" ? (
          <Key swatch={<span className="inline-block size-3 border border-[#55514c] bg-[#efe9df]" />} text={`Footing ${ftIn(S.footL)} × ${ftIn(S.footW)}`} />
        ) : (
          <Key swatch={<span className="inline-block h-0 w-5 border-t-2 border-dashed border-steel" />} text={`Beam ${S.beamB}″ × ${S.beamD}″`} />
        )}
        <span className="text-muted">
          {ftIn(W)} × {ftIn(L)} · bays {ftIn(W / (f.nW - 1))} × {ftIn(L / (f.nL - 1))}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">
        Schematic, not for construction. Room sizes are rough; the architect and structural engineer make the final drawing.
      </p>
    </figure>
  );
}

function Key({ swatch, text }: { swatch: React.ReactNode; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {swatch}
      {text}
    </span>
  );
}

function Stairs({ r, Y }: { r: PlanRoom; Y: (y: number) => number }) {
  // Two flights side by side, treads about 10″ apart, running front to back.
  const n = Math.max(4, Math.floor(r.h / 0.85));
  const mid = r.x + r.w / 2;
  return (
    <g stroke="#8a857e" strokeWidth={0.1}>
      {Array.from({ length: n }, (_, i) => {
        const y = r.y + ((i + 1) * r.h) / (n + 1);
        return <line key={i} x1={r.x + 0.3} y1={Y(y)} x2={r.x + r.w - 0.3} y2={Y(y)} />;
      })}
      <line x1={mid} y1={Y(r.y + 0.3)} x2={mid} y2={Y(r.y + r.h - 0.3)} stroke="#55514c" strokeWidth={0.2} />
    </g>
  );
}

/** Dimension line with ticks at each point and the distance between them. */
function Dims({ a, at, fs, horizontal, total, totalAt }: { a: number[]; at: number; fs: number; horizontal?: boolean; total: number; totalAt: number }) {
  const sorted = [...a].sort((p, q) => p - q);
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  const tick = fs * 0.4;
  const line = (p1: number, p2: number, pos: number, key: string) =>
    horizontal ? <line key={key} x1={p1} y1={pos} x2={p2} y2={pos} /> : <line key={key} x1={pos} y1={p1} x2={pos} y2={p2} />;
  const tk = (p: number, pos: number, key: string) =>
    horizontal ? (
      <line key={key} x1={p - tick} y1={pos + tick} x2={p + tick} y2={pos - tick} />
    ) : (
      <line key={key} x1={pos - tick} y1={p + tick} x2={pos + tick} y2={p - tick} />
    );
  const txt = (p: number, pos: number, s: string, key: string, size: number) =>
    horizontal ? (
      <text key={key} x={p} y={pos - fs * 0.3} fontSize={size} textAnchor="middle" stroke="none" fill="#1a1a1a">
        {s}
      </text>
    ) : (
      <text
        key={key}
        x={pos - fs * 0.3}
        y={p}
        fontSize={size}
        textAnchor="middle"
        stroke="none"
        fill="#1a1a1a"
        transform={`rotate(-90 ${pos - fs * 0.3} ${p})`}
      >
        {s}
      </text>
    );
  return (
    <g stroke="#5d6166" strokeWidth={0.12}>
      {line(lo, hi, at, "l")}
      {sorted.map((p, i) => tk(p, at, "t" + i))}
      {sorted.length > 2 && sorted.slice(1).map((p, i) => {
        const span = p - sorted[i];
        return span > fs * 2.2 ? txt((p + sorted[i]) / 2, at, ftIn(span), "s" + i, fs * 0.8) : null;
      })}
      {line(lo, hi, totalAt, "L")}
      {tk(lo, totalAt, "T0")}
      {tk(hi, totalAt, "T1")}
      {txt((lo + hi) / 2, totalAt, ftIn(total), "tt", fs)}
    </g>
  );
}
