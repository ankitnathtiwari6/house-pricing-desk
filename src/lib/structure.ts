/**
 * The RCC frame: column grid, columns, beams, slab, footings, plinth beam.
 *
 * Standard sizes follow what is commonly built for houses around Deoria and Gorakhpur, by number of floors.
 * They are a minimum the team is comfortable with, not a structural design: a structural engineer must
 * sign off the real drawings.
 *
 * Prices: the per-sq-ft material amounts in the model already include the standard frame. When someone
 * changes the frame, only the difference in concrete and steel between their frame and the standard one
 * is added (or taken off). So the standard house always prices exactly as before.
 */

export interface Structure {
  /** Largest distance between columns, ft */
  span: number;
  /** Column size, inches (width × depth) */
  colB: number;
  colD: number;
  /** Column main bars: how many, and diameter in mm */
  colBars: number;
  colDia: number;
  /** Beam size, inches (width × overall depth, slab included) */
  beamB: number;
  beamD: number;
  beamBars: number;
  beamDia: number;
  /** Roof slab thickness, inches; slab bars diameter (mm) and spacing (inches, both ways) */
  slabT: number;
  slabDia: number;
  slabSpacing: number;
  /** Footing size: length × width in ft, thickness in inches; mesh bar diameter (mm, at 6″) */
  footL: number;
  footW: number;
  footT: number;
  footDia: number;
  /** Plinth beam, inches */
  plinthB: number;
  plinthD: number;
}

/** Standard frame for G, G+1, G+2, G+3, G+4. */
const STANDARD: Structure[] = [
  { span: 14, colB: 9, colD: 9, colBars: 4, colDia: 12, beamB: 9, beamD: 12, beamBars: 4, beamDia: 12, slabT: 4.5, slabDia: 8, slabSpacing: 6, footL: 4, footW: 4, footT: 12, footDia: 10, plinthB: 9, plinthD: 12 },
  { span: 14, colB: 9, colD: 12, colBars: 4, colDia: 12, beamB: 9, beamD: 12, beamBars: 4, beamDia: 12, slabT: 4.5, slabDia: 8, slabSpacing: 6, footL: 5, footW: 5, footT: 12, footDia: 12, plinthB: 9, plinthD: 12 },
  { span: 14, colB: 9, colD: 15, colBars: 6, colDia: 12, beamB: 9, beamD: 15, beamBars: 6, beamDia: 12, slabT: 4.5, slabDia: 8, slabSpacing: 6, footL: 5.5, footW: 5.5, footT: 15, footDia: 12, plinthB: 9, plinthD: 12 },
  { span: 14, colB: 12, colD: 15, colBars: 6, colDia: 16, beamB: 9, beamD: 15, beamBars: 6, beamDia: 12, slabT: 5, slabDia: 8, slabSpacing: 6, footL: 6, footW: 6, footT: 18, footDia: 12, plinthB: 9, plinthD: 15 },
  { span: 14, colB: 12, colD: 18, colBars: 8, colDia: 16, beamB: 9, beamD: 18, beamBars: 6, beamDia: 16, slabT: 5, slabDia: 10, slabSpacing: 6, footL: 7, footW: 7, footT: 18, footDia: 12, plinthB: 9, plinthD: 15 },
];

export function standardStructure(floors: number): Structure {
  return { ...STANDARD[Math.min(Math.max(Math.round(floors), 1), 5) - 1] };
}

export const BAR_DIAS = [8, 10, 12, 16, 20, 25];

/** Field labels, for the settings and for "changes from the package". */
export const STRUCTURE_FIELDS: { key: keyof Structure; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: "span", label: "Column spacing", unit: "ft", min: 8, max: 20, step: 0.5 },
  { key: "colB", label: "Column width", unit: "in", min: 9, max: 24, step: 1 },
  { key: "colD", label: "Column depth", unit: "in", min: 9, max: 30, step: 1 },
  { key: "colBars", label: "Column bars", unit: "bars", min: 4, max: 12, step: 2 },
  { key: "colDia", label: "Column bar size", unit: "mm", min: 8, max: 25, step: 1 },
  { key: "beamB", label: "Beam width", unit: "in", min: 9, max: 18, step: 1 },
  { key: "beamD", label: "Beam depth", unit: "in", min: 9, max: 30, step: 1 },
  { key: "beamBars", label: "Beam bars", unit: "bars", min: 4, max: 10, step: 1 },
  { key: "beamDia", label: "Beam bar size", unit: "mm", min: 8, max: 25, step: 1 },
  { key: "slabT", label: "Slab thickness", unit: "in", min: 4, max: 8, step: 0.5 },
  { key: "slabDia", label: "Slab bar size", unit: "mm", min: 8, max: 12, step: 1 },
  { key: "slabSpacing", label: "Slab bar spacing", unit: "in", min: 4, max: 10, step: 0.5 },
  { key: "footL", label: "Footing length", unit: "ft", min: 3, max: 10, step: 0.5 },
  { key: "footW", label: "Footing width", unit: "ft", min: 3, max: 10, step: 0.5 },
  { key: "footT", label: "Footing thickness", unit: "in", min: 9, max: 30, step: 1 },
  { key: "footDia", label: "Footing bar size", unit: "mm", min: 8, max: 20, step: 1 },
  { key: "plinthB", label: "Plinth beam width", unit: "in", min: 9, max: 15, step: 1 },
  { key: "plinthD", label: "Plinth beam depth", unit: "in", min: 9, max: 24, step: 1 },
];

/** Front width of the plot, ft. If not given, a 3:4 plot (1,200 sq ft → 30 × 40). */
export function frontWidth(plinth: number, width?: number): number {
  return width && width > 5 ? width : Math.max(10, Math.round(Math.sqrt(Math.max(100, plinth) * 0.75)));
}

export interface FrameInput {
  plinth: number;
  width?: number;
  floors: number;
  /** Ceiling height, ft */
  height: number;
  foundation: boolean;
  depth: number;
}

export interface Frame {
  W: number;
  L: number;
  /** Columns across the front and along the depth, and in all */
  nW: number;
  nL: number;
  columns: number;
  /** Beam length on one floor (all grid lines), rft */
  beamLen: number;
  /** Concrete, m³, above plinth (columns, beams, slabs) and below (footings, column necks, plinth beam) */
  concreteUp: number;
  concreteDown: number;
  /** Steel, kg */
  steelUp: number;
  steelDown: number;
}

const FT3 = 0.0283168; // m³ per cft
const FT = 0.3048; // m per ft
const kgPerM = (dia: number) => (dia * dia) / 162;
const TIE = kgPerM(8); // 8 mm ties and stirrups at 6″

/** Concrete and steel in the frame. */
export function frame(h: FrameInput, S: Structure): Frame {
  const N = Math.max(1, Math.round(h.floors));
  const P = Math.max(100, h.plinth);
  const W = frontWidth(P, h.width);
  const L = P / W;
  // A foot over the spacing is allowed before another column line (15 ft front: one span, about 14′3″ clear).
  const nW = Math.max(1, Math.ceil((W - 1) / S.span)) + 1;
  const nL = Math.max(1, Math.ceil((L - 1) / S.span)) + 1;
  const C = nW * nL;
  const beamLen = nW * L + nL * W;
  const H = h.height > 0 ? h.height : 10;
  const storey = H + S.slabT / 12;
  const colArea = (S.colB * S.colD) / 144;
  const tieLen = (2 * (S.colB + S.colD)) / 12; // ft per tie, hooks included roughly

  // Above plinth
  const colV = C * colArea * storey * N;
  const beamV = beamLen * (S.beamB / 12) * (Math.max(0, S.beamD - S.slabT) / 12) * N;
  const slabV = P * (S.slabT / 12) * N;
  const colSteel = C * N * (S.colBars * kgPerM(S.colDia) * storey * 1.1 + (storey * 2 + 1) * tieLen * TIE) * FT;
  const beamSteel = beamLen * N * (S.beamBars * kgPerM(S.beamDia) * 1.15 + 2 * ((2 * (S.beamB + S.beamD)) / 12) * TIE) * FT;
  const slabSteel = P * N * 2 * (12 / S.slabSpacing) * kgPerM(S.slabDia) * FT * 1.3;

  // Below plinth
  let downV = 0;
  let downSteel = 0;
  if (h.foundation) {
    const neckH = Math.max(0, h.depth + 1.5 - S.footT / 12); // footing top to plinth top
    const footV = C * S.footL * S.footW * (S.footT / 12);
    const neckV = C * colArea * neckH;
    const pbV = beamLen * (S.plinthB / 12) * (S.plinthD / 12);
    downV = footV + neckV + pbV;
    const mesh = C * ((S.footW * 12) / 6 + 1 + (S.footL * 12) / 6 + 1) * ((S.footL + S.footW) / 2) * kgPerM(S.footDia);
    const neck = C * (S.colBars * kgPerM(S.colDia) * (neckH + 1.5 + S.footT / 12) + (neckH * 2 + 1) * tieLen * TIE);
    const pb = beamLen * (4 * kgPerM(12) * 1.15 + 2 * ((2 * (S.plinthB + S.plinthD)) / 12) * TIE);
    downSteel = (mesh + neck + pb) * FT;
  }
  return { W, L, nW, nL, columns: C, beamLen, concreteUp: (colV + beamV + slabV) * FT3, concreteDown: downV * FT3, steelUp: colSteel + beamSteel + slabSteel, steelDown: downSteel };
}

/** RCC 1:1.5:3 per m³: cement bags, coarse sand (morang) cft, aggregate (gitti) cft. */
export const RCC_MIX = { cement: 8.06, morang: 14.8, gitti: 29.7 };

/**
 * Extra (or saved) material when the frame differs from the standard one for this house.
 * Zero for the standard frame.
 */
export function frameDelta(h: FrameInput, changes: Partial<Structure> | undefined) {
  const none = { up: { cement: 0, morang: 0, gitti: 0, steel: 0 }, down: { cement: 0, morang: 0, gitti: 0, steel: 0 } };
  if (!changes || !Object.keys(changes).length) return none;
  const std = standardStructure(h.floors);
  const a = frame(h, { ...std, ...changes });
  const b = frame(h, std);
  const part = (dv: number, ds: number) => ({ cement: dv * RCC_MIX.cement, morang: dv * RCC_MIX.morang, gitti: dv * RCC_MIX.gitti, steel: ds });
  return { up: part(a.concreteUp - b.concreteUp, a.steelUp - b.steelUp), down: part(a.concreteDown - b.concreteDown, a.steelDown - b.steelDown) };
}

/** Column centre lines, ft: across the front (xs) and front to back (ys). Evenly spaced. */
export function gridLines(f: Frame) {
  const xs = Array.from({ length: f.nW }, (_, i) => (i * f.W) / (f.nW - 1));
  const ys = Array.from({ length: f.nL }, (_, j) => (j * f.L) / (f.nL - 1));
  return { xs, ys };
}

/** One line for quotes and PDFs: "Columns 9″ × 12″ with 4 bars of 12 mm, beams 9″ × 12″, slab 4.5″, footings 5′ × 5′". */
export function structureLine(floors: number, changes: Partial<Structure> | undefined, foundation: boolean): string {
  const S = { ...standardStructure(floors), ...changes };
  return (
    `Columns ${S.colB}″ × ${S.colD}″ with ${S.colBars} bars of ${S.colDia} mm, beams ${S.beamB}″ × ${S.beamD}″, slab ${S.slabT}″` +
    (foundation ? `, footings ${S.footL}′ × ${S.footW}′ × ${S.footT}″` : "")
  );
}
