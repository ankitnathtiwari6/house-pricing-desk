/**
 * Plain-language helpers for the "Find prices" flow: what the team found,
 * why each rate is what it is, and how much of an item a house uses.
 */
import { calc, referenceHouse } from "./pricing";
import { seedResearch } from "./seed";
import { dayFmt } from "./format";
import type { BuildingInputs, CalcResult, Catalogue, CatItem, CatOption, Finding, Model, PackageIndex } from "./types";

/** The house every explanation uses: G+1, 1,200 sq ft plinth, Standard. */
export const TYPICAL = { plinth: 1200, floors: 2, pkg: 1 as PackageIndex, label: "a typical G+1 house (1,200 sq ft plinth, Standard)" };

export function typicalResult(cat: Catalogue, K: Model): CalcResult {
  return calc(referenceHouse(TYPICAL.plinth, TYPICAL.floors, TYPICAL.pkg, true), TYPICAL.pkg, {}, cat, K);
}

/** Lowest, middle (median) and highest of a list of prices. */
export function priceStats(prices: number[]) {
  const p = prices.filter((x) => x > 0).sort((a, b) => a - b);
  if (!p.length) return null;
  const m = p.length >> 1;
  const middle = p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2;
  return { count: p.length, low: p[0], high: p[p.length - 1], middle: Math.round(middle * 100) / 100 };
}

/** Aim: three shop prices per item before we trust its rate. */
export const TARGET = 3;

export function itemStatus(found: number): { label: string; tone: "none" | "some" | "done" } {
  if (found >= TARGET) return { label: "Checked", tone: "done" };
  if (found > 0) return { label: `${found} of ${TARGET} prices`, tone: "some" };
  return { label: "Not checked yet", tone: "none" };
}

/** Where our estimate (the price quotes use before shop prices exist) came from. */
export function sourceText(o: CatOption): string {
  if (o.source?.name) return o.source.name + (o.source.at ? `, ${dayFmt(o.source.at)}` : "");
  if (o.defaultRate == null) return "Entered by the team";
  return "First price sheet (estimate)";
}

/** The price quotes use: middle shop price, else our estimate. */
export function usedPrice(o: CatOption, market: number | undefined) {
  return market ?? o.rate;
}

/** a vs b as a signed percentage, or null. */
export function diffPct(a: number | undefined | null, b: number | undefined | null): number | null {
  if (a == null || b == null || !(b > 0)) return null;
  return Math.round(((a - b) / b) * 100);
}

const f = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

/** How the quantity of an item is worked out, in words. `floors` picks the floor-dependent numbers. */
export function usageRule(item: CatItem, K: Model, floors = TYPICAL.floors): string {
  const i = Math.min(Math.max(floors, 1), 5) - 1;
  const R: Record<string, string> = {
    cement: `${f(K.sCement)} bags for every sq ft of built-up area (columns, beams, slabs, mortar, plaster), plus ${f(K.fCement)} bags per sq ft of plinth for the foundation.`,
    steel: `${f(K.sSteel[i])} kg for every sq ft of built-up area (taller houses need more), plus ${f(K.fSteel[i])} kg per sq ft of plinth for the foundation.`,
    bricks: `${f(K.bricks)} bricks for every sq ft of built-up area (9-inch outer walls, 4½-inch inner walls, parapet).`,
    morang: `${f(K.sMorang)} cft for every sq ft of built-up area (concrete and outside plaster), plus ${f(K.fMorang)} cft per sq ft of plinth for the foundation.`,
    sand: `${f(K.sSand)} cft for every sq ft of built-up area (brick mortar, inside plaster), plus ${f(K.fSand)} cft per sq ft of plinth for the foundation.`,
    gitti: `${f(K.sGitti)} cft for every sq ft of built-up area (concrete), plus ${f(K.fGitti)} cft per sq ft of plinth for the foundation.`,
    civlab: "Paid per sq ft of built-up area to the thekedar for RCC, brickwork and plaster.",
    fndlab: "Paid per sq ft of plinth. A deeper foundation costs a little more.",
    fill: `Plinth area × ${f(K.fillH)} ft of filling, from ground to floor level.`,
    termite: "Whole plinth area is treated once.",
    dpc: "Along all walls at plinth level, before the brickwork starts.",
    bwire: "About 1 kg for every 100 kg of steel, to tie the bars.",
    apron: "A 2 ft wide strip all round the house, so rain does not soak the foundation.",
    elev: "About 40% of the front face of the house gets the feature finish.",
    mains: "One cable run per floor, from the meter to the floor's board.",
    traps: "One per toilet and per kitchen, plus one for the yard or wash area.",
    rwp: "2 pipes from roof to ground (3 for a plinth over 1,500 sq ft).",
    drain: "One set: 3 chambers and about 60 ft of pipe to the septic tank or sewer.",
    geyser: "One per toilet. Basic gives only the point; the client buys the geyser.",
    floortile: `${f(K.floorTile)} sq ft of tile for every sq ft of built-up area (rooms only, not walls or stairs).`,
    tilelay: "All floor, wall and anti-skid tiles together.",
    walltile: "140 sq ft per toilet and 40 sq ft per kitchen.",
    antiskid: "40 sq ft per toilet and 25 sq ft per floor for balcony and open areas.",
    granite: "55 sq ft per floor for stairs, plus 30 sq ft per kitchen top.",
    paintint: `${f(K.intPaint)} sq ft of painted wall and ceiling for every sq ft of built-up area.`,
    paintext: "Outside walls, worked out from the plinth size and house height.",
    wpterrace: "Roof area: one plinth, plus the stair room.",
    wptoilet: "One per toilet.",
    frame: "One for every room door, plus one for the main door.",
    shutter: "One per bedroom, one per kitchen and one per floor.",
    maindoor: "One per house.",
    toiletdoor: "One per toilet.",
    window: `${f(K.winRatio * 100)}% of the built-up area as window opening.`,
    vent: "One per toilet.",
    railing: "25 rft per floor for the stairs, plus the balcony length.",
    elec: `One point for every ${f(K.ptsPer)} sq ft of built-up area.`,
    db: "One board per floor.",
    earth: "One set per house.",
    fix: "Per sq ft of built-up area.",
    wire: `One point for every ${f(K.ptsPer)} sq ft of built-up area.`,
    switch: `One point for every ${f(K.ptsPer)} sq ft of built-up area.`,
    elecl: `One point for every ${f(K.ptsPer)} sq ft of built-up area.`,
    cpvc: "One set per toilet.",
    swr: "One set per toilet.",
    wc: "One per toilet.",
    basin: "One per toilet.",
    bathacc: "One set per toilet.",
    taps: "One set per toilet.",
    shower: "One set per toilet.",
    pipes: "One set per toilet.",
    sanitary: "One set per toilet.",
    cp: "One set per toilet.",
    ksink: "One per kitchen.",
    tank: "1,000 litres per floor.",
    ceiling: "Only in Premium and Luxury: 20% of the floor area (50% in Luxury).",
    modkit: "Only in Premium and Luxury: 80 sq ft of cabinet per kitchen.",
    wardrobe: "Only in Luxury: 42 sq ft per bedroom.",
  };
  if (R[item.id]) return R[item.id];
  if (item.ref) return "For checking only. Quotes use the labour contract and overhead rates, so this is not added again.";
  if (item.group === "Outside") return "Only added when the client asks for it, on the Price a house page.";
  return item.unit === "sqft" ? "Per sq ft of built-up area." : "One lump sum per house.";
}

/** "What to ask the shop" tips, taken from the research checklist and matched to items. */
const TIP_MAP: Record<string, string[]> = {
  cement: ["cement"],
  steel: ["steel", "bwire"],
  bricks: ["bricks"],
  aggr: ["morang", "sand", "gitti"],
  tiles: ["floortile", "walltile", "antiskid", "tilelay"],
  sanit: ["wc", "basin", "bathacc", "taps", "shower"],
  elec: ["wire", "switch", "elecl", "db", "fix", "mains"],
  plumb: ["cpvc", "swr", "ksink", "traps", "rwp", "drain"],
  paint: ["paintint", "paintext"],
  timber: ["frame"],
  doors: ["shutter", "maindoor", "toiletdoor"],
  windows: ["window"],
  tanks: ["tank", "pump"],
  wp: ["wpterrace", "wptoilet", "dpc"],
  int: ["ceiling", "modkit", "wardrobe"],
  thek: ["civlab", "fndlab"],
  bore: ["bore"],
  wages: ["wmason", "whelper", "wcarp", "wbar", "welec", "wplumb", "wpaint", "wtile"],
  equip: ["emixer", "evib", "ejcb"],
  transport: ["ttrolley", "ttruck", "ttanker"],
  conn: ["conn"],
};
let TIPS: Record<string, string> | null = null;
export function tipFor(itemId: string): string {
  if (!TIPS) {
    TIPS = {};
    const all = seedResearch().flatMap((g) => g.items);
    for (const [rid, items] of Object.entries(TIP_MAP)) {
      const r = all.find((x) => x.id === rid);
      if (r) for (const id of items) TIPS[id] = r.title + (r.detail ? ". " + r.detail : "");
    }
  }
  return TIPS[itemId] ?? "";
}

/** Research ids already covered by an item's tip (so the separate checklist only shows the rest). */
export const COVERED_RESEARCH = new Set(Object.keys(TIP_MAP));

/** How much of an item the typical house uses, and what it costs there. */
export function usageIn(r: CalcResult, itemId: string) {
  const lines = r.lines.filter((x) => x.itemId === itemId);
  const qty = lines.reduce((a, x) => a + x.qty, 0);
  const amount = lines.reduce((a, x) => a + x.amount, 0);
  return { qty, amount, share: r.total ? amount / r.total : 0 };
}

export function findingsFor(all: Finding[], itemId: string) {
  return all.filter((x) => x.itemId === itemId);
}

/** Labour, services and fees: no brand choice, shown on the Fixed costs tab. */
export function isFixed(it: CatItem): boolean {
  return it.kind === "fixed";
}

/** Order of sections on the Fixed costs tab. Items the team adds go last. */
export const FIXED_SECTIONS = ["Labour contracts", "Daily wages", "Equipment hire", "Transport", "Services and fees", "Added by the team"];

/**
 * Short "how we count it" for one line of a priced house, with the numbers filled in.
 * Sales and site staff read this next to the quantity.
 */
export function howCounted(group: string, itemId: string, qty: number, I: BuildingInputs, K: Model, bua: number): string {
  const P = Math.max(1, I.plinth);
  const per = (base: number, what: string) => `${q(qty / Math.max(1, base))} per sq ft of ${what}`;
  if (group === "Foundation") {
    if (itemId === "fill") return `Plinth area × ${q(K.fillH)} ft high`;
    if (itemId === "termite") return "Whole plinth area";
    if (itemId === "dpc") return "Along all walls at plinth level";
    if (itemId === "fndlab") return `Plinth area, for a ${q(I.depth)} ft deep foundation`;
    return per(P, `plinth, ${q(I.depth)} ft deep foundation`);
  }
  const R: Record<string, string> = {
    cement: per(bua, "built-up area"),
    steel: per(bua, "built-up area"),
    bricks: per(bua, "built-up area"),
    morang: per(bua, "built-up area"),
    sand: per(bua, "built-up area"),
    gitti: per(bua, "built-up area"),
    civlab: "Whole built-up area",
    bwire: "1 kg per 100 kg of steel",
    apron: "All round the house, 2 ft wide",
    elev: "40% of the front face",
    mains: "One run per floor",
    traps: "One per toilet and kitchen, one for the yard",
    rwp: `${I.plinth > 1500 ? 3 : 2} pipes from roof to ground`,
    drain: "One set",
    geyser: "One per toilet",
    floortile: `${Math.round(K.floorTile * 100)}% of built-up area (rooms only)`,
    walltile: "140 sq ft per toilet, 40 per kitchen",
    antiskid: "40 sq ft per toilet, 25 per floor (balcony)",
    tilelay: "All the tiles above",
    granite: "55 sq ft per floor (stairs), 30 per kitchen (slab)",
    paintint: `${q(K.intPaint)} sq ft of wall and ceiling per sq ft built`,
    paintext: "All outside walls",
    wpterrace: "Roof area",
    wptoilet: "One per toilet",
    frame: "One per door, plus the main door",
    shutter: "Bedrooms, kitchens, one more per floor",
    maindoor: "One",
    toiletdoor: "One per toilet",
    window: `${Math.round(K.winRatio * 100)}% of built-up area`,
    vent: "One per toilet",
    railing: "25 rft per floor (stairs), plus balcony",
    wire: `One point per ${q(K.ptsPer)} sq ft`,
    switch: `One point per ${q(K.ptsPer)} sq ft`,
    elecl: `One point per ${q(K.ptsPer)} sq ft`,
    db: "One per floor",
    earth: "One set",
    fix: "Whole built-up area",
    cpvc: "One per toilet",
    swr: "One per toilet",
    wc: "One per toilet",
    basin: "One per toilet",
    bathacc: "One set per toilet",
    taps: "One set per toilet",
    shower: "One set per toilet",
    ksink: "One per kitchen",
    tank: "1,000 litres per floor",
    ceiling: `${Math.round(I.ceilingShare * 100)}% of the floor area`,
    modkit: "80 sq ft of cabinet per kitchen",
    wardrobe: "42 sq ft per bedroom",
  };
  return R[itemId] ?? (qty === 1 ? "One per house" : "Per sq ft of built-up area");
}
const q = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: n >= 10 ? 1 : 2 });
