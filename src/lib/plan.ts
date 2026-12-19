/**
 * A schematic floor plan: where the rooms go on each floor, on the column grid.
 * Not an architect's plan. It shows the client and the team roughly how the rooms fit and where
 * the columns and beams run.
 *
 * Coordinates are in feet: x across the front (0 … W), y from the front (0) to the back (L).
 *
 * Usual layout in this area:
 *  - front band: drawing room (ground) or family hall (upper floors), and the kitchen(s)
 *  - middle band: stairs, passage and toilets
 *  - back band: bedrooms (extra bedrooms move to the front band)
 */

export type RoomKind = "living" | "family" | "kitchen" | "bed" | "toilet" | "stair" | "passage" | "dining" | "terrace";

export interface PlanRoom {
  kind: RoomKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where to write the name, if not the middle (the passage, partly covered by toilets). */
  label?: { x: number; y: number; w: number; h: number };
}

export interface FloorCounts {
  beds: number;
  toilets: number;
  kitchens: number;
}

/** Spread the house's rooms over the floors. Extra rooms go to the lower floors first. */
export function roomsByFloor(total: FloorCounts, floors: number): FloorCounts[] {
  const N = Math.max(1, Math.round(floors));
  const spread = (n: number) => Array.from({ length: N }, (_, i) => Math.floor(n / N) + (i < n % N ? 1 : 0));
  const beds = spread(Math.max(0, total.beds));
  const toilets = spread(Math.max(0, total.toilets));
  // Kitchens: one per floor from the ground up until they run out.
  const kitchens = Array.from({ length: N }, (_, i) => (i < total.kitchens ? 1 + (i === 0 ? Math.max(0, total.kitchens - N) : 0) : 0));
  return beds.map((b, i) => ({ beds: b, toilets: toilets[i], kitchens: kitchens[i] }));
}

/** Move v to the nearest grid line if one is close, so walls sit on beams where they can. */
function snap(v: number, lines: number[], within = 2.5) {
  let best = v;
  let d = within;
  for (const g of lines) {
    if (Math.abs(g - v) < d) {
      d = Math.abs(g - v);
      best = g;
    }
  }
  return best;
}

/** Split a width into parts by weight; inner edges snap to the grid. */
function split(x0: number, x1: number, weights: number[], grid: number[]): [number, number][] {
  const total = weights.reduce((a, w) => a + w, 0) || 1;
  const out: [number, number][] = [];
  let a = x0;
  let acc = 0;
  weights.forEach((w, i) => {
    acc += w;
    let b = i === weights.length - 1 ? x1 : x0 + ((x1 - x0) * acc) / total;
    // Snap to a beam line only if both rooms stay at least 3 ft wide.
    const sb = snap(b, grid, 1.5);
    const next = i < weights.length - 1 ? x0 + ((x1 - x0) * (acc + weights[i + 1])) / total : x1;
    if (i < weights.length - 1 && sb - a >= 3 && next - sb >= 3) b = sb;
    out.push([a, b]);
    a = b;
  });
  return out;
}

/**
 * Rooms on one floor.
 * xs, ys: grid lines (column centres) across and along the depth.
 */
export function planFloor(W: number, L: number, floor: number, c: FloorCounts, xs: number[], ys: number[]): PlanRoom[] {
  if (W < 20) return planNarrow(W, L, floor, c, ys);
  if (L < 26) return planShallow(W, L, floor, c, xs, ys);
  const rooms: PlanRoom[] = [];
  // Bands sit on beam lines where they can.
  const bay = ys.length > 1 ? ys[1] - ys[0] : L;
  const near = Math.max(2.5, bay * 0.55);
  let y1 = snap(L * 0.4, ys, near);
  let y2 = snap(L * 0.64, ys, near);
  if (y2 - y1 < 7) y2 = Math.min(L - 8, y1 + 7);
  if (y2 - y1 < 6) y1 = Math.max(8, y2 - 6);

  // Back band: bedrooms, as many as fit at about 9 ft wide each.
  const cap = Math.max(1, Math.floor(W / 9));
  const back = Math.min(c.beds, cap);
  const frontBeds = c.beds - back;
  const backNames = back ? Array.from({ length: back }, () => "Bedroom") : [floor === 0 ? "Dining" : "Hall"];
  // Bedrooms deeper than about 15 ft leave a lobby / dining strip in front of them.
  let yb = y2;
  if (back && L - y2 > 17) {
    yb = snap(L - 14, ys, 2);
    rooms.push({ kind: floor === 0 ? "dining" : "family", name: floor === 0 ? "Dining / lobby" : "Lobby", x: 0, y: y2, w: W, h: yb - y2 });
  }
  split(0, W, backNames.map(() => 1), xs).forEach(([a, b], i) =>
    rooms.push({ kind: back ? "bed" : floor === 0 ? "dining" : "family", name: backNames[i], x: a, y: yb, w: b - a, h: L - yb }),
  );

  // Middle band: toilets from the left against the bedrooms (at most 7′6″ deep), stairs on the right,
  // passage in front of the toilets and between.
  const sw = Math.min(9, Math.max(6.5, W * 0.3));
  const minPass = 3.5;
  const band = y2 - y1;
  const th = band > 10 ? 7.5 : band;
  const tw = c.toilets ? Math.max(3.5, Math.min(6, (W - sw - minPass) / c.toilets)) : 0;
  const toilets: PlanRoom[] = [];
  let x = 0;
  for (let i = 0; i < c.toilets; i++) {
    const w = Math.min(tw, W - sw - x - 2);
    if (w < 3) break;
    toilets.push({ kind: "toilet", name: "Toilet", x, y: y2 - th, w, h: th });
    x += w;
  }
  // The passage is drawn under the toilets; its name goes in the larger open part.
  const side = { x, y: y1, w: W - sw - x, h: band };
  const strip = { x: 0, y: y1, w: W - sw, h: band - th };
  const open = th < band && strip.w * strip.h > side.w * side.h ? strip : side;
  rooms.push({ kind: "passage", name: x === 0 ? "Lobby" : "Passage", x: 0, y: y1, w: W - sw, h: band, label: open });
  rooms.push(...toilets);
  rooms.push({ kind: "stair", name: "Stairs", x: W - sw, y: y1, w: sw, h: band });

  // Front band: drawing room / hall, kitchens, extra bedrooms.
  const front: { kind: RoomKind; name: string; w: number }[] = [
    { kind: floor === 0 ? "living" : "family", name: floor === 0 ? "Drawing room" : "Family hall", w: 1.6 },
    ...Array.from({ length: c.kitchens }, () => ({ kind: "kitchen" as const, name: "Kitchen", w: 0.85 })),
    ...Array.from({ length: frontBeds }, () => ({ kind: "bed" as const, name: "Bedroom", w: 1 })),
  ];
  split(0, W, front.map((f) => f.w), xs).forEach(([a, b], i) => rooms.push({ kind: front[i].kind, name: front[i].name, x: a, y: 0, w: b - a, h: y1 }));
  return rooms;
}

/**
 * Shallow, wide plots (less than 26 ft deep): two rows across.
 * Front: drawing room or hall, kitchens, stairs. Back: bedrooms with a toilet between pairs.
 */
function planShallow(W: number, L: number, floor: number, c: FloorCounts, xs: number[], ys: number[]): PlanRoom[] {
  const rooms: PlanRoom[] = [];
  const y1 = snap(L * 0.5, ys, 2);
  const front: { kind: RoomKind; name: string; w: number }[] = [
    { kind: floor === 0 ? "living" : "family", name: floor === 0 ? "Drawing room" : "Family hall", w: 1.6 },
    ...Array.from({ length: c.kitchens }, () => ({ kind: "kitchen" as const, name: "Kitchen", w: 0.9 })),
    { kind: "stair", name: "Stairs", w: 0.8 },
  ];
  split(0, W, front.map((f) => f.w), xs).forEach(([a, b], i) => rooms.push({ kind: front[i].kind, name: front[i].name, x: a, y: 0, w: b - a, h: y1 }));
  const back: { kind: RoomKind; name: string; w: number }[] = [];
  let t = c.toilets;
  for (let i = 0; i < Math.max(1, c.beds); i++) {
    back.push(c.beds ? { kind: "bed", name: "Bedroom", w: 1 } : { kind: floor === 0 ? "dining" : "family", name: floor === 0 ? "Dining" : "Hall", w: 1 });
    if (t > 0) {
      back.push({ kind: "toilet", name: "Toilet", w: 0.45 });
      t--;
    }
  }
  for (; t > 0; t--) back.push({ kind: "toilet", name: "Toilet", w: 0.45 });
  split(0, W, back.map((f) => f.w), xs).forEach(([a, b], i) => rooms.push({ kind: back[i].kind, name: back[i].name, x: a, y: y1, w: b - a, h: L - y1 }));
  return rooms;
}

/**
 * Narrow plots (under 20 ft front, common in town): rooms one behind the other.
 * Front to back: drawing room or hall, kitchen (with a toilet beside it if it fits), stairs with
 * toilets beside them, then bedrooms, each with an attached toilet while toilets are left.
 */
function planNarrow(W: number, L: number, floor: number, c: FloorCounts, ys: number[]): PlanRoom[] {
  type Row = { weight: number; make: (y: number, h: number) => PlanRoom[] };
  const rows: Row[] = [];
  let toiletsLeft = c.toilets;
  const tw = Math.min(6, Math.max(4, W * 0.35));
  const take = () => (toiletsLeft > 0 ? (toiletsLeft--, true) : false);

  rows.push({
    weight: 1.15,
    make: (y, h) => [{ kind: floor === 0 ? "living" : "family", name: floor === 0 ? "Drawing room" : "Family hall", x: 0, y, w: W, h }],
  });
  for (let k = 0; k < c.kitchens; k++) {
    const t = take();
    rows.push({
      weight: 0.8,
      make: (y, h) =>
        t
          ? [
              { kind: "kitchen", name: "Kitchen", x: 0, y, w: W - tw, h },
              { kind: "toilet", name: "Toilet", x: W - tw, y, w: tw, h },
            ]
          : [{ kind: "kitchen", name: "Kitchen", x: 0, y, w: W, h }],
    });
  }
  const sw = Math.min(7.5, Math.max(6, W * 0.45));
  const t = take();
  rows.push({
    weight: 0.85,
    make: (y, h) => [
      ...(t ? [{ kind: "toilet" as const, name: "Toilet", x: 0, y, w: Math.min(tw, W - sw - 0.5), h }] : []),
      { kind: "passage", name: t ? "" : "Passage", x: t ? Math.min(tw, W - sw - 0.5) : 0, y, w: W - sw - (t ? Math.min(tw, W - sw - 0.5) : 0), h },
      { kind: "stair", name: "Stairs", x: W - sw, y, w: sw, h },
    ],
  });
  const beds = c.beds || 1;
  for (let i = 0; i < beds; i++) {
    const real = c.beds > 0;
    const bt = real && take();
    rows.push({
      weight: 1,
      make: (y, h) =>
        bt
          ? [
              { kind: "bed", name: "Bedroom", x: 0, y, w: W - tw, h },
              { kind: "toilet", name: "Toilet", x: W - tw, y, w: tw, h: Math.min(h, 7.5) },
              ...(h > 9 ? [{ kind: "passage" as const, name: "", x: W - tw, y: y + 7.5, w: tw, h: h - 7.5 }] : []),
            ]
          : [{ kind: real ? "bed" : floor === 0 ? "dining" : "family", name: real ? "Bedroom" : floor === 0 ? "Dining" : "Hall", x: 0, y, w: W, h }],
    });
  }
  // Row depths by weight, edges on beam lines where they are close.
  const total = rows.reduce((a, r) => a + r.weight, 0);
  const out: PlanRoom[] = [];
  let y = 0;
  let acc = 0;
  rows.forEach((r, i) => {
    acc += r.weight;
    let e = i === rows.length - 1 ? L : (L * acc) / total;
    const se = snap(e, ys, 3);
    if (i < rows.length - 1 && se - y >= 4 && L - se >= 4) e = se;
    out.push(...r.make(y, e - y));
    y = e;
  });
  return out;
}

/** Roof: open terrace with the stair room over the stairs. */
export function planRoof(W: number, L: number, xs: number[], ys: number[]): PlanRoom[] {
  const ground = planFloor(W, L, 1, { beds: 0, toilets: 0, kitchens: 0 }, xs, ys);
  const st = ground.find((r) => r.kind === "stair")!;
  return [
    { kind: "terrace", name: "Open terrace", x: 0, y: 0, w: W, h: L },
    { ...st, name: "Stair room" },
  ];
}

/** Feet as 10′6″. */
export function ftIn(v: number): string {
  const t = Math.round(v * 12);
  const f = Math.floor(t / 12);
  const i = t % 12;
  return i ? `${f}′${i}″` : `${f}′`;
}

/** True when the rooms asked for do not fit this floor at a usable size (the drawing squeezes them). */
export function isTight(rooms: PlanRoom[], c: FloorCounts): boolean {
  const toilets = rooms.filter((r) => r.kind === "toilet").length;
  return toilets < c.toilets || rooms.some((r) => (r.kind === "bed" || r.kind === "kitchen") && Math.min(r.w, r.h) < 7);
}
