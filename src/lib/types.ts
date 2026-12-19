import type { Structure } from "./structure";

export type Group =
  | "Foundation"
  | "Structure"
  | "Finishes"
  | "Doors & windows"
  | "Services"
  | "Interiors"
  | "Outside";

export interface CatOption {
  id: string;
  label: string;
  rate: number;
  low: number;
  high: number;
  /** Seed rate, kept so the UI can show "yours (default X)" and restore it. Undefined for options added by the team. */
  defaultRate?: number;
  /** Price we looked up online, for comparison. Often covers less (no labour, frame or fitting), so quotes do not use it directly. */
  online?: OnlinePrice;
  /** Who last set `rate` by hand. */
  source?: PriceSource;
  /** Kept from earlier versions; not used any more. */
  basis?: RateBasis;
}

export interface OnlinePrice {
  price: number | null;
  source: string;
  url?: string;
  /** What exactly was priced, and any working. */
  note?: string;
  at: string;
}

export interface PriceSource {
  name: string;
  url?: string;
  note?: string;
  /** ISO date the price was looked up. */
  at?: string;
}

export interface RateBasis {
  /** found = middle of shop prices the team found; typed = typed in by hand */
  kind: "found" | "typed";
  by: string;
  at: string;
  /** How many shop prices it was based on (kind found). */
  count?: number;
}

/** One price the team found at a shop or dealer. */
export interface Finding {
  id: string;
  itemId: string;
  optionId: string;
  price: number;
  shop: string;
  place: string;
  note: string;
  by: string;
  at: string;
}

export interface CatItem {
  id: string;
  group: Group;
  name: string;
  unit: string;
  /** Option id used by each package: 0 Basic, 1 Standard, 2 Premium, 3 Luxury. */
  packageDefaults: string[];
  options: CatOption[];
  /** True for items added by the team (not in the seed). */
  custom?: boolean;
  /** "fixed": labour, services and fees with no brand choice. Shown on the Fixed costs tab. */
  kind?: "fixed";
  /** Heading on the Fixed costs tab, e.g. "Daily wages". */
  section?: string;
  /** Reference rate for checking only (daily wages, hire, transport). Never added to quotes. */
  ref?: boolean;
}

export type Catalogue = Record<string, CatItem>;

export interface Model {
  sCement: number;
  sMorang: number;
  sSand: number;
  sGitti: number;
  bricks: number;
  sSteel: number[];
  fCement: number;
  fMorang: number;
  fSand: number;
  fGitti: number;
  fSteel: number[];
  fFac: number[];
  fillH: number;
  floorTile: number;
  intPaint: number;
  winRatio: number;
  ptsPer: number;
  mumty: number;
  months: number[];
  salary: number;
  sites: number;
  oh: number;
  design: number;
  cont: number;
  margin: number;
  gst: number;
  gstOn: number;
}

/** 0 Basic, 1 Standard, 2 Premium, 3 Luxury */
export type PackageIndex = 0 | 1 | 2 | 3;

/** Per-quote brand overrides: item id → option id, or "none" when the client does not want the item. */
export type Overrides = Record<string, string>;

export interface BuildingInputs {
  /** Plinth area per floor, sq ft */
  plinth: number;
  /** Number of floors: 1 = G, 2 = G+1 … 5 = G+4 */
  floors: number;
  foundation: boolean;
  /** Foundation depth, ft */
  depth: number;
  /** Ceiling height (floor to ceiling), ft. 10 is standard; older quotes without it count as 10. */
  height: number;
  stairRoom: boolean;
  beds: number;
  toilets: number;
  kitchens: number;
  /** Balcony railing, rft */
  balcony: number;
  falseCeiling: boolean;
  modularKitchen: boolean;
  wardrobes: boolean;
  /** Share of floor area with false ceiling, 0–1 */
  ceilingShare: number;
  /** Front width of the house, ft. Empty: a 3:4 plot (1,200 sq ft → 30 × 40). Used for the column grid and the drawing. */
  width?: number;
  /** Changes from the standard RCC frame for this many floors (see lib/structure). Empty: standard. */
  structure?: Partial<Structure>;
}

export type OwnerType = "male" | "female" | "female1cr" | "joint";

export interface OutsideInputs {
  wallLength: number;
  wallHeight: number;
  /** 0 = no gate */
  gateWidth: number;
  gateHeight: number;
  boreDepth: number;
  soilCft: number;
  pavingSqft: number;
  approvalFees: number;
  septic: boolean;
  connection: boolean;
  propertyValue: number;
  owner: OwnerType;
}

export interface QuoteInputs {
  building: BuildingInputs;
  outside: OutsideInputs;
  pkg: PackageIndex;
  overrides: Overrides;
}

export interface BoqLine {
  group: Group;
  itemId: string;
  optionId: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface CalcResult {
  lines: BoqLine[];
  /** Built-up area */
  bua: number;
  direct: number;
  foundationCost: number;
  months: number;
  supervision: number;
  overheads: number;
  design: number;
  contingency: number;
  margin: number;
  preGst: number;
  gst: number;
  total: number;
  /** ₹ per sq ft of BUA */
  perSqft: number;
}

export interface AddonLine {
  itemId: string;
  optionId: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  label: string;
}

export interface AddonResult {
  lines: AddonLine[];
  work: number;
  preGst: number;
  gst: number;
  total: number;
  approvals: number;
  registration: number;
  propertyValue: number;
}

export interface Client {
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export interface SavedQuote {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  client: Client;
  inputs: QuoteInputs;
  /** Snapshot of the main figures at save time. */
  result: { perSqft: number; total: number; bua: number; outsideTotal: number; grandTotal: number };
}

export interface RateChange {
  id: string;
  itemId: string;
  optionId: string;
  oldRate: number | null;
  newRate: number | null;
  note?: string;
  by: string;
  at: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  detail: string;
}

export interface ResearchGroup {
  group: string;
  items: ResearchItem[];
}

export interface ResearchStatus {
  done: boolean;
  notes: string;
  by: string;
  at: string;
}

export interface Company {
  name: string;
  phone: string;
  gstin: string;
  address: string;
  /** data: URL */
  logo: string;
}

export type Role = "admin" | "member";

export interface Profile {
  name: string;
  role: Role;
}
