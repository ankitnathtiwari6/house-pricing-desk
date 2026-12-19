/**
 * Pricing model. Pure functions: no React, no storage.
 * Ported line for line from the working prototype (calc / addons).
 */
import type {
  AddonLine,
  AddonResult,
  BoqLine,
  BuildingInputs,
  CalcResult,
  Catalogue,
  Group,
  Model,
  OutsideInputs,
  Overrides,
  OwnerType,
  PackageIndex,
} from "./types";
import { frame, frameDelta, standardStructure } from "./structure";

export const PACKAGES = ["Basic", "Standard", "Premium", "Luxury"] as const;
export const FLOOR_LABELS = ["G", "G+1", "G+2", "G+3", "G+4"] as const;
export const GROUPS: Group[] = [
  "Foundation",
  "Structure",
  "Finishes",
  "Doors & windows",
  "Services",
  "Interiors",
  "Outside",
];

/** Override value meaning "the client does not want this item" (for example, they buy their own tiles). */
export const NOT_INCLUDED = "none";

/** Standard ceiling height the per-sq-ft amounts were worked out for, ft. */
export const STD_HEIGHT = 10;

/**
 * Taller floors mean taller walls and columns. Share of each item's amount that grows with height
 * (the rest is slabs, beams and floors, which do not): bricks are nearly all wall; cement and sand
 * are partly mortar and plaster; steel and gitti only in the columns.
 */
export const HEIGHT_SHARE = { bricks: 0.95, sand: 0.8, cement: 0.35, morang: 0.3, gitti: 0.15, steel: 0.12, paintint: 0.75 };

/**
 * Inner walls. The per-sq-ft amounts assume 2 bedrooms per floor. Each bedroom more (or fewer) on the
 * same plinth adds (or saves) about 25 rft of 4½″ brick wall. Per sq ft of wall face:
 * 5 bricks; mortar plus 12 mm plaster on both sides = 0.025 bag cement and 0.18 cft sand; paint on both sides.
 */
export const INNER_WALL = { rftPerBedroom: 25, bricks: 5, cement: 0.025, sand: 0.18, paint: 2 };

/** Stamp duty % by owner type. Registration fee (1%) is added on top. */
export const STAMP_DUTY: Record<OwnerType, { pct: number; label: string }> = {
  male: { pct: 7, label: "Male 7%" },
  female: { pct: 6, label: "Female 6%" },
  female1cr: { pct: 5, label: "Female, value up to ₹1 cr, 5%" },
  joint: { pct: 6.5, label: "Joint 6.5%" },
};
export const REGISTRATION_FEE_PCT = 1;

/** Option id used for item `itemId`: per-quote override, else the package default, else the first option. */
export function optionFor(cat: Catalogue, itemId: string, pkg: PackageIndex, overrides: Overrides = {}): string {
  const item = cat[itemId];
  if (!item) return "";
  const has = (o: string | undefined) => !!o && item.options.some((x) => x.id === o);
  const ov = overrides[itemId];
  if (has(ov)) return ov;
  const def = item.packageDefaults[pkg];
  if (has(def)) return def;
  return item.options[0]?.id ?? "";
}

/** Current rate for an item's option (0 if missing). */
export function rateOf(cat: Catalogue, itemId: string, optionId: string): number {
  const o = cat[itemId]?.options.find((x) => x.id === optionId);
  return o ? o.rate : 0;
}

const at = (arr: number[], floors: number) => arr[Math.min(Math.max(floors, 1), arr.length) - 1] ?? 0;

/** Package presets for interiors. */
export function packageInteriors(pkg: PackageIndex) {
  return {
    falseCeiling: pkg >= 2,
    modularKitchen: pkg >= 2,
    wardrobes: pkg >= 3,
    ceilingShare: pkg >= 3 ? 0.5 : 0.2,
  };
}

/** Roof-to-roof price of the building. */
export function calc(
  I: BuildingInputs,
  pkg: PackageIndex,
  overrides: Overrides,
  cat: Catalogue,
  K: Model,
): CalcResult {
  const N = Math.max(1, Math.round(I.floors));
  const P = Math.max(0, I.plinth);
  const B = P * N + (I.stairRoom ? K.mumty : 0);
  const lines: BoqLine[] = [];
  const add = (group: Group, itemId: string, qty: number, unit?: string) => {
    if (!(qty > 0) || !cat[itemId] || overrides[itemId] === NOT_INCLUDED) return;
    const optionId = optionFor(cat, itemId, pkg, overrides);
    const rate = rateOf(cat, itemId, optionId);
    lines.push({ group, itemId, optionId, qty, unit: unit || cat[itemId].unit, rate, amount: qty * rate });
  };
  // Ceiling height and bedrooms change the walls (see HEIGHT_SHARE and INNER_WALL).
  const H = I.height > 0 ? Math.min(20, Math.max(7, I.height)) : STD_HEIGHT;
  const tall = (share: number) => 1 + share * (H / STD_HEIGHT - 1);
  const innerWall = INNER_WALL.rftPerBedroom * (I.beds - 2 * N) * H; // sq ft of wall face, + or −

  // A frame bigger (or smaller) than the standard one for this many floors: only the difference is added.
  const fi = { plinth: P, width: I.width, floors: N, height: H, foundation: I.foundation, depth: I.depth };
  const fr = frameDelta(fi, I.structure);
  // House outline and grid, for items counted along walls (DPC, apron, rainwater pipes, elevation).
  const grid = frame(fi, { ...standardStructure(N), ...I.structure });
  const front = grid.W;
  const perimeter = 2 * (grid.W + grid.L);
  const facadeH = N * (H + 1) + 3; // floors + slabs + parapet

  if (I.foundation) {
    const fd = 0.7 + (0.3 * I.depth) / 5;
    const ff = at(K.fFac, N) * fd;
    add("Foundation", "cement", P * K.fCement * ff + fr.down.cement);
    add("Foundation", "steel", P * at(K.fSteel, N) * fd + fr.down.steel);
    add("Foundation", "morang", P * K.fMorang * ff + fr.down.morang);
    add("Foundation", "sand", P * K.fSand * ff);
    add("Foundation", "gitti", P * K.fGitti * ff + fr.down.gitti);
    add("Foundation", "fndlab", P * fd);
    add("Foundation", "fill", P * K.fillH);
    add("Foundation", "termite", P);
    add("Foundation", "dpc", grid.beamLen);
  }

  add("Structure", "cement", B * K.sCement * tall(HEIGHT_SHARE.cement) + innerWall * INNER_WALL.cement + fr.up.cement);
  add("Structure", "steel", B * at(K.sSteel, N) * tall(HEIGHT_SHARE.steel) + fr.up.steel);
  add("Structure", "bricks", B * K.bricks * tall(HEIGHT_SHARE.bricks) + innerWall * INNER_WALL.bricks);
  add("Structure", "morang", B * K.sMorang * tall(HEIGHT_SHARE.morang) + fr.up.morang);
  add("Structure", "sand", B * K.sSand * tall(HEIGHT_SHARE.sand) + innerWall * INNER_WALL.sand);
  add("Structure", "gitti", B * K.sGitti * tall(HEIGHT_SHARE.gitti) + fr.up.gitti);
  add("Structure", "civlab", B);
  // Binding wire: about 1 kg per 100 kg of steel tied.
  add("Structure", "bwire", lines.filter((x) => x.itemId === "steel").reduce((a, x) => a + x.qty, 0) * 0.01);

  const T = I.toilets;
  const Kc = I.kitchens;
  const wall = T * 140 + Kc * 40;
  const anti = T * 40 + N * 25;
  const floor = B * K.floorTile;
  add("Finishes", "floortile", floor);
  add("Finishes", "walltile", wall);
  add("Finishes", "antiskid", anti);
  add("Finishes", "tilelay", floor + wall + anti);
  add("Finishes", "granite", N * 55 + Kc * 30);
  add("Finishes", "paintint", B * K.intPaint * tall(HEIGHT_SHARE.paintint) + innerWall * INNER_WALL.paint);
  add("Finishes", "paintext", 4.3 * Math.sqrt(P) * ((H + 0.5) * N + 5) * 0.85);
  add("Finishes", "wpterrace", P + (I.stairRoom ? K.mumty : 0));
  add("Finishes", "wptoilet", T);
  add("Finishes", "apron", perimeter);
  add("Finishes", "elev", front * facadeH * 0.4);

  const doors = I.beds + Kc + N;
  add("Doors & windows", "frame", doors + 1);
  add("Doors & windows", "shutter", doors);
  add("Doors & windows", "maindoor", 1);
  add("Doors & windows", "toiletdoor", T);
  add("Doors & windows", "window", B * K.winRatio);
  add("Doors & windows", "vent", T);
  add("Doors & windows", "railing", 25 * N + I.balcony);

  // Items are added only if they exist in the catalogue. The original price sheet had combined
  // items (elec, pipes, sanitary, cp); the current list splits them into what is actually bought.
  const points = Math.round(B / Math.max(1, K.ptsPer));
  add("Services", "elec", points);
  add("Services", "wire", points);
  add("Services", "switch", points);
  add("Services", "elecl", points);
  add("Services", "db", N);
  add("Services", "mains", N);
  add("Services", "earth", 1);
  add("Services", "fix", B);
  add("Services", "pipes", T);
  add("Services", "cpvc", T);
  add("Services", "swr", T);
  add("Services", "traps", T + Kc + 1);
  add("Services", "rwp", (P > 1500 ? 3 : 2) * facadeH);
  add("Services", "drain", 1);
  add("Services", "sanitary", T);
  add("Services", "wc", T);
  add("Services", "basin", T);
  add("Services", "bathacc", T);
  add("Services", "cp", T);
  add("Services", "taps", T);
  add("Services", "shower", T);
  add("Services", "geyser", T);
  add("Services", "ksink", Kc);
  add("Services", "tank", 1000 * N);

  if (I.falseCeiling) add("Interiors", "ceiling", P * N * I.ceilingShare);
  if (I.modularKitchen) add("Interiors", "modkit", 80 * Kc);
  if (I.wardrobes) add("Interiors", "wardrobe", 42 * I.beds);

  // Items the team added get one unit per BUA sq ft (their unit is expected to be "sqft") — see addCustomLines.
  addCustomLines(lines, cat, pkg, overrides, B);

  const direct = lines.reduce((a, x) => a + x.amount, 0);
  const foundationCost = lines.filter((x) => x.group === "Foundation").reduce((a, x) => a + x.amount, 0);
  const months = at(K.months, N) + (I.foundation ? 1 : 0);
  const supervision = (K.salary * months) / Math.max(1, K.sites);
  const overheads = (direct * K.oh) / 100;
  const design = B * K.design;
  const C = direct + supervision + overheads + design;
  const contingency = (C * K.cont) / 100;
  const margin = ((C + contingency) * K.margin) / 100;
  const preGst = C + contingency + margin;
  const gst = K.gstOn ? (preGst * K.gst) / 100 : 0;
  const total = preGst + gst;
  return {
    lines,
    bua: B,
    direct,
    foundationCost,
    months,
    supervision,
    overheads,
    design,
    contingency,
    margin,
    preGst,
    gst,
    total,
    perSqft: B ? total / B : 0,
  };
}

/**
 * Items added by the team (custom: true) outside the "Outside" group are priced per sq ft of BUA,
 * or as one lump sum ("set" / "nos" / "lumpsum" units). Seed items are never touched here.
 */
function addCustomLines(lines: BoqLine[], cat: Catalogue, pkg: PackageIndex, overrides: Overrides, B: number) {
  for (const item of Object.values(cat)) {
    if (!item.custom || item.group === "Outside" || overrides[item.id] === NOT_INCLUDED) continue;
    const optionId = optionFor(cat, item.id, pkg, overrides);
    const rate = rateOf(cat, item.id, optionId);
    const perArea = item.unit === "sqft";
    const qty = perArea ? B : 1;
    if (!(qty > 0) || !(rate > 0)) continue;
    lines.push({ group: item.group, itemId: item.id, optionId, qty, unit: item.unit, rate, amount: qty * rate });
  }
}

/** Outside works, approvals and registration: priced separately from roof-to-roof. */
export function addons(
  O: OutsideInputs,
  pkg: PackageIndex,
  overrides: Overrides,
  cat: Catalogue,
  K: Model,
): AddonResult {
  const lines: AddonLine[] = [];
  const add = (itemId: string, qty: number, label?: string) => {
    if (!(qty > 0) || !cat[itemId] || overrides[itemId] === NOT_INCLUDED) return;
    const optionId = optionFor(cat, itemId, pkg, overrides);
    const rate = rateOf(cat, itemId, optionId);
    lines.push({ itemId, optionId, qty, unit: cat[itemId].unit, rate, amount: qty * rate, label: label || cat[itemId].name });
  };
  const n = (v: number) => (Number.isFinite(v) ? v : 0);

  add(
    "bwall",
    (n(O.wallLength) * Math.max(0, n(O.wallHeight))) / 5,
    `Boundary wall ${n(O.wallLength)} rft × ${n(O.wallHeight)} ft`,
  );
  if (n(O.gateWidth) > 0) add("gate", n(O.gateWidth) * n(O.gateHeight), `Gate ${n(O.gateWidth)} × ${n(O.gateHeight)} ft`);
  if (O.septic) add("septic", 1);
  const bd = n(O.boreDepth);
  if (bd > 0) {
    add("bore", bd, `Borewell ${bd} ft`);
    add("pump", 1);
    add("pumpacc", bd);
  }
  if (O.connection) add("conn", 1);
  add("soil", n(O.soilCft));
  add("pave", n(O.pavingSqft));
  // Team-added Outside items: one lump sum each.
  for (const item of Object.values(cat)) {
    if (item.custom && item.group === "Outside") add(item.id, 1);
  }

  const work = lines.reduce((a, x) => a + x.amount, 0);
  const withCont = work * (1 + K.cont / 100);
  const mar = (withCont * K.margin) / 100;
  const preGst = withCont + mar;
  const gst = K.gstOn ? (preGst * K.gst) / 100 : 0;
  const pv = n(O.propertyValue);
  const registration = pv > 0 ? (pv * (STAMP_DUTY[O.owner].pct + REGISTRATION_FEE_PCT)) / 100 : 0;
  return {
    lines,
    work,
    preGst,
    gst,
    total: preGst + gst,
    approvals: n(O.approvalFees),
    registration,
    propertyValue: pv,
  };
}

/** Round up to the next multiple of `step` (₹50 for slabs). */
export const ceilTo = (v: number, step = 50) => Math.ceil(v / step) * step;

/** Reference house used for the price slab table. */
export function referenceHouse(plinth: number, floors: number, pkg: PackageIndex, foundation: boolean): BuildingInputs {
  return {
    plinth,
    floors,
    foundation,
    depth: 4.5,
    height: STD_HEIGHT,
    stairRoom: true,
    beds: 2 * floors,
    toilets: 2 * floors,
    kitchens: floors <= 2 ? 1 : floors,
    balcony: 10 * floors,
    ...packageInteriors(pkg),
  };
}

export interface SlabTable {
  /** rows[pkg][floorIndex] = ₹/sq ft rounded up to ₹50 */
  rows: number[][];
  /** Without foundation, same shape */
  without: number[][];
  with: number[][];
  /** foundationAdds[pkg][floorIndex] = with − without (rounded slabs) */
  foundationAdds: number[][];
}

export function slabTable(plinth: number, cat: Catalogue, K: Model, withFoundation: boolean): SlabTable {
  const withF: number[][] = [];
  const withoutF: number[][] = [];
  for (let p = 0 as PackageIndex; p < 4; p = (p + 1) as PackageIndex) {
    withF.push([]);
    withoutF.push([]);
    for (let n = 1; n <= 5; n++) {
      withF[p].push(ceilTo(calc(referenceHouse(plinth, n, p, true), p, {}, cat, K).perSqft));
      withoutF[p].push(ceilTo(calc(referenceHouse(plinth, n, p, false), p, {}, cat, K).perSqft));
    }
  }
  return {
    rows: withFoundation ? withF : withoutF,
    with: withF,
    without: withoutF,
    foundationAdds: withF.map((r, p) => r.map((v, i) => v - withoutF[p][i])),
  };
}

/** Cost per BUA sq ft by bucket, for "Where the money goes". Overheads are listed on their own. */
export function breakdown(r: CalcResult) {
  const by = (g: Group) => r.lines.filter((x) => x.group === g).reduce((a, x) => a + x.amount, 0);
  const B = r.bua || 1;
  return [
    { key: "Foundation", value: by("Foundation") / B },
    { key: "Structure", value: by("Structure") / B },
    { key: "Finishes", value: by("Finishes") / B },
    { key: "Doors & windows", value: by("Doors & windows") / B },
    { key: "Services", value: by("Services") / B },
    { key: "Interiors", value: by("Interiors") / B },
    { key: "Supervision & site", value: (r.supervision + r.overheads + r.design) / B },
    { key: "Contingency & margin", value: (r.contingency + r.margin) / B },
    { key: "GST", value: r.gst / B },
  ];
}
