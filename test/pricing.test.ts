import { describe, expect, it } from "vitest";
import { calc, slabTable, packageInteriors, addons } from "@/lib/pricing";
import { seedModel } from "@/lib/seed";
import type { BuildingInputs, CatItem, Catalogue } from "@/lib/types";
import specItems from "./fixtures/spec-catalogue.json";
import { frame, standardStructure, frameDelta } from "@/lib/structure";

// The formula is checked against the original price sheet from the spec (fixed numbers),
// not the app's current list, which the team keeps updating.
const cat: Catalogue = Object.fromEntries((specItems as unknown as CatItem[]).map((i) => [i.id, i]));
const K = seedModel();

function house(p: Partial<BuildingInputs>, pkg: 0 | 1 | 2 | 3): BuildingInputs {
  return {
    plinth: 1000, floors: 1, foundation: true, depth: 4.5, height: 10, stairRoom: true,
    beds: 2, toilets: 2, kitchens: 1, balcony: 0, ...packageInteriors(pkg), ...p,
  };
}

describe("calc", () => {
  it("Standard G+1, 1200 sq ft plinth, 4 bed, 4 toilets", () => {
    const I = house({ plinth: 1200, floors: 2, beds: 4, toilets: 4, kitchens: 1, balcony: 20, depth: 4.5, stairRoom: true }, 1);
    const w = calc(I, 1, {}, cat, K);
    const wo = calc({ ...I, foundation: false }, 1, {}, cat, K);
    expect(Math.round(w.perSqft)).toBe(2259);
    expect(Math.round(wo.perSqft)).toBe(2033);
    expect(w.total / 1e5).toBeCloseTo(56.9, 1);
    expect(w.months).toBe(9);
  });
  it("Standard G, 1400 sq ft plinth, 2 bed, 2 toilets", () => {
    const I = house({ plinth: 1400, floors: 1, beds: 2, toilets: 2, kitchens: 1, balcony: 20, depth: 4.5, stairRoom: true }, 1);
    const w = calc(I, 1, {}, cat, K);
    const wo = calc({ ...I, foundation: false }, 1, {}, cat, K);
    expect(Math.round(w.perSqft)).toBe(2452);
    expect(Math.round(wo.perSqft)).toBe(2077);
  });
});

describe("slab table", () => {
  const t = slabTable(1000, cat, K, true);
  it("with foundation", () => {
    expect(t.rows).toEqual([
      [2250, 2050, 2000, 2000, 2000],
      [2600, 2350, 2350, 2350, 2350],
      [3150, 2800, 2850, 2850, 2850],
      [4150, 3750, 3850, 3850, 3850],
    ]);
  });
  it("foundation adds (Standard row)", () => {
    expect(t.foundationAdds[1]).toEqual([350, 200, 200, 150, 150]);
  });
});

describe("addons", () => {
  it("prices outside works, approvals and registration", () => {
    const r = addons(
      { wallLength: 100, wallHeight: 5, gateWidth: 12, gateHeight: 6, boreDepth: 120, soilCft: 0, pavingSqft: 0,
        approvalFees: 25000, septic: true, connection: true, propertyValue: 3000000, owner: "female" },
      1, {}, cat, K,
    );
    // 100×1800 + 72×650 + 95000 + 120×150 + 18000 + 120×90 + 12000
    expect(r.work).toBe(180000 + 46800 + 95000 + 18000 + 18000 + 10800 + 12000);
    expect(r.preGst).toBeCloseTo(r.work * 1.03 * 1.12, 6);
    expect(r.total).toBeCloseTo(r.preGst * 1.18, 6);
    expect(r.registration).toBe(210000); // (6% + 1%) of 30 L
    expect(r.approvals).toBe(25000);
  });
  it("brand override changes rate, not quantity", () => {
    const I = house({ plinth: 1200, floors: 2, beds: 4, toilets: 4, balcony: 20 }, 1);
    const a = calc(I, 1, {}, cat, K), b = calc(I, 1, { steel: "local" }, cat, K);
    const sa = a.lines.filter((l) => l.itemId === "steel"), sb = b.lines.filter((l) => l.itemId === "steel");
    expect(sb.map((l) => l.qty)).toEqual(sa.map((l) => l.qty));
    expect(sb[0].rate).toBe(54);
    expect(b.total).toBeLessThan(a.total);
  });
});

import { pdfText } from "@/lib/exporters";
describe("pdfText", () => {
  it("replaces characters the PDF fonts cannot draw", () => {
    expect(pdfText("Door frame (chaukhat) 3′6″ × 7′")).toBe(`Door frame (chaukhat) 3'6" × 7'`);
    expect(pdfText("Sal 4″×2½″ – ₹4,800")).toBe(`Sal 4"×2½" – Rs 4,800`);
  });
  it("leaves out local names in Hindi script", () => {
    expect(pdfText("Coarse sand (मौरंग)")).toBe("Coarse sand");
    expect(pdfText("Bricks (ईंट), per brick")).toBe("Bricks, per brick");
  });
});

import { priceStats, sourceText, diffPct, itemStatus } from "@/lib/discover";
import { pricedCatalogue } from "@/lib/store";

describe("shop prices", () => {
  it("summarises low, middle and high", () => {
    expect(priceStats([])).toBeNull();
    expect(priceStats([66, 61, 70])).toEqual({ count: 3, low: 61, high: 70, middle: 66 });
    expect(priceStats([60, 64, 62, 70])?.middle).toBe(63);
  });
  it("labels sources and differences", () => {
    expect(sourceText({ id: "a", label: "x", rate: 65, low: 61, high: 72, defaultRate: 65 })).toBe("First price sheet (estimate)");
    expect(sourceText({ id: "a", label: "x", rate: 65, low: 0, high: 0, source: { name: "IndiaMART" } })).toBe("IndiaMART");
    expect(diffPct(70, 65)).toBe(8);
    expect(diffPct(undefined, 65)).toBeNull();
    expect(itemStatus(0).label).toBe("Not checked yet");
    expect(itemStatus(3).tone).toBe("done");
  });
});

describe("market prices", () => {
  it("quotes use the middle shop price when there is one", () => {
    const f = (price: number) => ({ id: String(price), itemId: "steel", optionId: "jindal", price, shop: "", place: "", note: "", by: "", at: "2026-12-18" });
    const pc = pricedCatalogue(cat, [f(66), f(69), f(67)]);
    expect(pc.steel.options.find((o) => o.id === "jindal")?.rate).toBe(67);
    expect(pc.steel.options.find((o) => o.id === "tata")?.rate).toBe(66);
    expect(pc.cement).toBe(cat.cement);
  });
});

import { NOT_INCLUDED } from "@/lib/pricing";
import { quoteChanges } from "@/lib/changes";
describe("estimating: height, bedrooms, removing items, changes from the package", () => {
  const I = house({ plinth: 1200, floors: 2, beds: 4, toilets: 4, kitchens: 1, balcony: 20 }, 1);
  const qty = (r: ReturnType<typeof calc>, id: string) => r.lines.filter((l) => l.itemId === id).reduce((a, l) => a + l.qty, 0);
  const base = calc(I, 1, {}, cat, K);
  it("a taller ceiling needs more bricks and costs more; slabs stay the same", () => {
    const tall = calc({ ...I, height: 11 }, 1, {}, cat, K);
    expect(qty(tall, "bricks") / qty(base, "bricks")).toBeCloseTo(1 + 0.95 * 0.1, 3);
    expect(tall.perSqft).toBeGreaterThan(base.perSqft);
    expect(qty(tall, "wpterrace")).toBe(qty(base, "wpterrace"));
  });
  it("a third bedroom per floor adds inner walls", () => {
    const more = calc({ ...I, beds: 6 }, 1, {}, cat, K);
    expect(qty(more, "bricks") - qty(base, "bricks")).toBeCloseTo(2 * 25 * 10 * 5, 6);
    expect(more.perSqft).toBeGreaterThan(base.perSqft);
  });
  it("an item the client does not want is left out", () => {
    const r = calc(I, 1, { floortile: NOT_INCLUDED }, cat, K);
    expect(r.lines.some((l) => l.itemId === "floortile")).toBe(false);
    expect(r.perSqft).toBeLessThan(base.perSqft);
  });
  it("lists each change from the package with its effect", () => {
    const q = { pkg: 0 as const, overrides: { window: cat.window.options[2].id }, building: { ...I, ...packageInteriors(0), height: 11 } };
    const c = quoteChanges(q, cat, K);
    expect(c.changes.map((x) => x.key).sort()).toEqual(["height", "item:window"]);
    for (const x of c.changes) expect(x.delta).toBeGreaterThan(0);
    expect(c.now).toBeGreaterThan(c.base);
    const none = quoteChanges({ pkg: 0, overrides: {}, building: { ...I, ...packageInteriors(0) } }, cat, K);
    expect(none.changes).toEqual([]);
    expect(none.now).toBeCloseTo(none.base, 6);
  });
});

describe("structure", () => {
  const I = house({ plinth: 1200, floors: 2, beds: 4, toilets: 4, kitchens: 1, balcony: 20 }, 1);
  const base = calc(I, 1, {}, cat, K);
  it("the standard frame prices exactly as before", () => {
    expect(calc({ ...I, structure: {} }, 1, {}, cat, K).perSqft).toBe(base.perSqft);
    expect(calc({ ...I, structure: standardStructure(2) }, 1, {}, cat, K).perSqft).toBeCloseTo(base.perSqft, 6);
  });
  it("bigger columns cost more, smaller ones less", () => {
    const big = calc({ ...I, structure: { colB: 9, colD: 18, colBars: 6 } }, 1, {}, cat, K);
    const small = calc({ ...I, structure: { colD: 9 } }, 1, {}, cat, K);
    expect(big.perSqft).toBeGreaterThan(base.perSqft);
    expect(small.perSqft).toBeLessThan(base.perSqft);
  });
  it("a bigger footing only changes the foundation", () => {
    const f = calc({ ...I, structure: { footL: 6, footW: 6 } }, 1, {}, cat, K);
    const st = (r: typeof base) => r.lines.filter((x) => x.group === "Structure").reduce((a, x) => a + x.amount, 0);
    expect(st(f)).toBeCloseTo(st(base), 6);
    expect(f.foundationCost).toBeGreaterThan(base.foundationCost);
  });
  it("more floors mean a heavier standard frame", () => {
    expect(standardStructure(1).colD).toBe(9);
    expect(standardStructure(3).colD).toBeGreaterThan(standardStructure(2).colD);
    const h = { plinth: 1200, floors: 2, height: 10, foundation: true, depth: 4.5 };
    const f = frame(h, standardStructure(2));
    expect(f.W).toBe(30);
    expect(f.columns).toBe(16); // 4 × 4 grid, spans about 10 × 13 ft
  });
  it("structure changes are listed with their effect", () => {
    const q = quoteChanges({ pkg: 1, overrides: {}, building: { ...I, structure: { colD: 18 } } }, cat, K);
    const c = q.changes.find((x) => x.key === "structure:colD");
    expect(c?.from).toBe("12″");
    expect(c!.delta).toBeGreaterThan(0);
  });
});


import { planFloor, roomsByFloor } from "@/lib/plan";
describe("plan drawing", () => {
  const h = { plinth: 1200, floors: 2, height: 10, foundation: true, depth: 4.5 };
  it("no change from the standard frame, no extra material", () => {
    expect(frameDelta(h, {})).toEqual(frameDelta(h, undefined));
    expect(frameDelta(h, {}).up.cement).toBe(0);
  });
  it("spreads rooms over floors and draws each one", () => {
    expect(roomsByFloor({ beds: 5, toilets: 4, kitchens: 1 }, 2)).toEqual([
      { beds: 3, toilets: 2, kitchens: 1 },
      { beds: 2, toilets: 2, kitchens: 0 },
    ]);
    const rooms = planFloor(30, 40, 0, { beds: 3, toilets: 2, kitchens: 1 }, [0, 10, 20, 30], [0, 13.33, 26.67, 40]);
    expect(rooms.filter((r) => r.kind === "bed")).toHaveLength(3);
    expect(rooms.filter((r) => r.kind === "toilet")).toHaveLength(2);
    // every room inside the outline
    for (const r of rooms) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= 30.001 && r.y + r.h <= 40.001).toBe(true);
  });
});
