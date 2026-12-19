/**
 * "Your changes from the package": every way a quote differs from the standard house of its package,
 * and how much each one moves the price per sq ft.
 *
 * The standard house for a package keeps the client's plinth, floors and foundation choice, and uses
 * the package defaults for everything else: 2 bedrooms and 2 toilets per floor, the usual kitchens and
 * balcony, a 4.5 ft foundation, a 10 ft ceiling, a stair room, the package's interiors and brands.
 */
import { calc, NOT_INCLUDED, PACKAGES, referenceHouse } from "./pricing";
import { standardStructure, STRUCTURE_FIELDS } from "./structure";
import type { BuildingInputs, Catalogue, Model, Overrides, PackageIndex } from "./types";

export interface QuoteInputsLite {
  pkg: PackageIndex;
  overrides: Overrides;
  building: BuildingInputs;
}

export interface Change {
  key: string;
  label: string;
  from: string;
  to: string;
  /** ₹ per sq ft this change adds (negative: saves), measured by undoing just this change. */
  delta: number;
  /** The inputs with this one change undone. */
  undo: (q: QuoteInputsLite) => QuoteInputsLite;
}

export function standardHouse(b: BuildingInputs, pkg: PackageIndex): BuildingInputs {
  return referenceHouse(b.plinth, b.floors, pkg, b.foundation);
}

type Fmt = (v: unknown) => string;
const count: Fmt = (v) => String(v);
const yes: Fmt = (v) => (v ? "Yes" : "No");
const ft: Fmt = (v) => `${v} ft`;

type Field = { key: keyof BuildingInputs; label: string; fmt: Fmt; when?: (b: BuildingInputs, s: BuildingInputs) => boolean };
const FIELDS: Field[] = [
  { key: "beds", label: "Bedrooms", fmt: count },
  { key: "toilets", label: "Toilets", fmt: count },
  { key: "kitchens", label: "Kitchens", fmt: count },
  { key: "balcony", label: "Balcony railing", fmt: (v) => `${v} rft` },
  { key: "height", label: "Ceiling height", fmt: ft },
  { key: "depth", label: "Foundation depth", fmt: ft, when: (b) => b.foundation },
  { key: "stairRoom", label: "Stair room on roof", fmt: yes },
  { key: "falseCeiling", label: "False ceiling", fmt: yes },
  { key: "ceilingShare", label: "False ceiling area", fmt: (v) => `${Math.round(Number(v) * 100)}% of floor`, when: (b, s) => b.falseCeiling && s.falseCeiling },
  { key: "modularKitchen", label: "Modular kitchen", fmt: yes },
  { key: "wardrobes", label: "Wardrobes", fmt: yes },
];

export function quoteChanges(q: QuoteInputsLite, cat: Catalogue, K: Model) {
  const std = standardHouse(q.building, q.pkg);
  const price = (x: QuoteInputsLite) => calc(x.building, x.pkg, x.overrides, cat, K).perSqft;
  const now = price(q);
  const base = price({ pkg: q.pkg, overrides: {}, building: std });
  const changes: Change[] = [];

  for (const f of FIELDS) {
    const a = q.building[f.key];
    const b = std[f.key];
    const height = (v: unknown) => (f.key === "height" && !(Number(v) > 0) ? 10 : v);
    if (height(a) === height(b) || (f.when && !f.when(q.building, std))) continue;
    const undo = (x: QuoteInputsLite) => ({ ...x, building: { ...x.building, [f.key]: b } });
    changes.push({ key: f.key, label: f.label, from: f.fmt(b), to: f.fmt(height(a)), delta: now - price(undo(q)), undo });
  }

  const stdS = standardStructure(q.building.floors);
  for (const f of STRUCTURE_FIELDS) {
    const v = q.building.structure?.[f.key];
    if (v === undefined || v === stdS[f.key]) continue;
    const undo = (x: QuoteInputsLite) => {
      const st = { ...x.building.structure };
      delete st[f.key];
      return { ...x, building: { ...x.building, structure: st } };
    };
    const unit = f.unit === "bars" ? "" : f.unit === "in" ? "″" : f.unit === "ft" ? " ft" : " mm";
    changes.push({ key: "structure:" + f.key, label: f.label, from: `${stdS[f.key]}${unit}`, to: `${v}${unit}`, delta: now - price(undo(q)), undo });
  }

  for (const [itemId, optionId] of Object.entries(q.overrides)) {
    const it = cat[itemId];
    if (!it) continue;
    const def = it.options.find((o) => o.id === it.packageDefaults[q.pkg]) ?? it.options[0];
    const to = optionId === NOT_INCLUDED ? "Not included" : it.options.find((o) => o.id === optionId)?.label;
    if (!to || optionId === def?.id) continue;
    const undo = (x: QuoteInputsLite) => {
      const ov = { ...x.overrides };
      delete ov[itemId];
      return { ...x, overrides: ov };
    };
    changes.push({ key: "item:" + itemId, label: it.name, from: def?.label ?? "", to, delta: now - price(undo(q)), undo });
  }

  return { pkgName: PACKAGES[q.pkg], base, now, changes, std };
}
