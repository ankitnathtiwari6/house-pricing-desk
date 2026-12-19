"use client";
/**
 * Browser-only data store. Everything lives in localStorage on this device;
 * nothing is sent to a server. Other open tabs see changes through the
 * `storage` event, so two tabs stay in step.
 */
import { useMemo, useSyncExternalStore } from "react";
import { packageInteriors } from "./pricing";
import { priceStats } from "./discover";
import { seedCatalogue, seedModel, seedResearch, SEED_ORDER } from "./seed";
import { uid } from "./format";
import type {
  CatItem,
  CatOption,
  Catalogue,
  Client,
  Company,
  Finding,
  Model,
  PackageIndex,
  Profile,
  QuoteInputs,
  RateChange,
  ResearchGroup,
  ResearchStatus,
  SavedQuote,
} from "./types";

export interface Draft {
  inputs: QuoteInputs;
  client: Client;
  /** Id of the saved quote this draft was opened from, if any. */
  savedId: string | null;
}

export interface AppState {
  catalogue: Catalogue;
  model: Model;
  history: RateChange[];
  findings: Finding[];
  quotes: SavedQuote[];
  research: ResearchGroup[];
  researchStatus: Record<string, ResearchStatus>;
  company: Company;
  profile: Profile;
  draft: Draft;
}

type Key = keyof AppState;
// v2: items split into what is actually bought (WC, basin, wires…); v1 data is not carried over.
const PREFIX = "hpd.v2.";
const KEYS: Key[] = ["catalogue", "model", "history", "findings", "quotes", "research", "researchStatus", "company", "profile", "draft"];

export const emptyClient = (): Client => ({ name: "", phone: "", address: "", notes: "" });

export function defaultInputs(): QuoteInputs {
  return {
    pkg: 1,
    overrides: {},
    building: {
      plinth: 1200,
      floors: 2,
      foundation: true,
      depth: 4.5,
      height: 10,
      stairRoom: true,
      beds: 4,
      toilets: 4,
      kitchens: 1,
      balcony: 20,
      ...packageInteriors(1),
    },
    outside: {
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
    },
  };
}

function defaults(): AppState {
  return {
    catalogue: seedCatalogue(),
    model: seedModel(),
    history: [],
    findings: [],
    quotes: [],
    research: seedResearch(),
    researchStatus: {},
    company: { name: "Your Construction Co.", phone: "", gstin: "", address: "Deoria, Uttar Pradesh", logo: "" },
    profile: { name: "", role: "admin" },
    draft: { inputs: defaultInputs(), client: emptyClient(), savedId: null },
  };
}

/** Server render and first client render use the seed, so markup matches. */
const SERVER_STATE: AppState = defaults();
let state: AppState | null = null;
const listeners = new Set<() => void>();

function read<K extends Key>(k: K, fallback: AppState[K]): AppState[K] {
  try {
    const raw = localStorage.getItem(PREFIX + k);
    if (raw == null) {
      // First run on this device: write the seed once. Never re-seeded after that.
      localStorage.setItem(PREFIX + k, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as AppState[K];
  } catch {
    return fallback;
  }
}

function loadAll(): AppState {
  const d = defaults();
  const s = {} as AppState;
  for (const k of KEYS) (s as unknown as Record<string, unknown>)[k] = read(k, d[k]);
  // Keep the draft shape current if fields were added later.
  s.draft = {
    ...d.draft,
    ...s.draft,
    inputs: {
      ...d.draft.inputs,
      ...s.draft?.inputs,
      building: { ...d.draft.inputs.building, ...s.draft?.inputs?.building },
      outside: { ...d.draft.inputs.outside, ...s.draft?.inputs?.outside },
    },
  };
  s.model = { ...d.model, ...s.model };
  s.catalogue = withSeedUpdates(s.catalogue, d.catalogue);
  return s;
}

/**
 * Things added to the seed after this browser first opened the app are copied in: online prices,
 * the fixed-cost tags, and items new to the list. Rates the team typed are never touched.
 */
function withSeedUpdates(cat: Catalogue, seed: Catalogue): Catalogue {
  let changed = false;
  const out: Catalogue = {};
  for (const [id, it] of Object.entries(cat)) {
    const sIt = seed[id];
    out[id] = !sIt
      ? it
      : {
          ...it,
          ...fixedTags(it, sIt),
          options: it.options.map((o) => {
            const so = sIt.options.find((x) => x.id === o.id);
            if (o.online || !so?.online) return o;
            changed = true;
            return { ...o, online: so.online };
          }),
        };
  }
  if (Object.keys(cat).some((id) => seed[id] && Object.keys(fixedTags(cat[id], seed[id])).length)) changed = true;
  for (const [id, sIt] of Object.entries(seed))
    if (!out[id]) {
      out[id] = sIt;
      changed = true;
    }
  return changed ? out : cat;
}

/** Tags and names that come from the seed. Seed item names (with local names in brackets) cannot be edited in the app. */
function fixedTags(it: CatItem, seed: CatItem): Partial<CatItem> {
  const out: Partial<CatItem> = {};
  if (!it.custom && it.name !== seed.name) out.name = seed.name;
  if (!it.kind && seed.kind) Object.assign(out, { kind: seed.kind, section: seed.section, ref: seed.ref });
  return out;
}

function get(): AppState {
  if (!state) state = loadAll();
  return state;
}

function emit() {
  for (const l of listeners) l();
}

function set(patch: Partial<AppState>) {
  const next = { ...get(), ...patch };
  state = next;
  for (const k of Object.keys(patch) as Key[]) {
    try {
      localStorage.setItem(PREFIX + k, JSON.stringify(next[k]));
    } catch (e) {
      console.error("Could not save", k, e);
      alert("Could not save to this browser's storage (it may be full). Export your data from Settings.");
    }
  }
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith(PREFIX) && state) {
      const k = e.key.slice(PREFIX.length) as Key;
      if (KEYS.includes(k) && e.newValue) {
        state = { ...state, [k]: JSON.parse(e.newValue) };
        emit();
      }
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, get, () => SERVER_STATE);
}

/** True once the browser store is in use (false during server render / hydration). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

const who = () => get().profile.name || "Someone";
const now = () => new Date().toISOString();

function logChange(itemId: string, optionId: string, oldRate: number | null, newRate: number | null, note?: string): RateChange {
  return { id: uid(), itemId, optionId, oldRate, newRate, note, by: who(), at: now() };
}

function updateItem(itemId: string, fn: (it: CatItem) => CatItem, changes: RateChange[] = []) {
  const s = get();
  const item = s.catalogue[itemId];
  if (!item) return;
  set({
    catalogue: { ...s.catalogue, [itemId]: fn(item) },
    ...(changes.length ? { history: [...changes, ...s.history].slice(0, 5000) } : {}),
  });
}

export const actions = {
  /* ---------- draft quote ---------- */
  setDraft(fn: (d: Draft) => Draft) {
    set({ draft: fn(get().draft) });
  },
  newQuote() {
    set({ draft: { inputs: defaultInputs(), client: emptyClient(), savedId: null } });
  },

  /* ---------- saved quotes ---------- */
  saveQuote(client: Client, result: SavedQuote["result"], asNew: boolean): string {
    const s = get();
    const existing = !asNew && s.draft.savedId ? s.quotes.find((q) => q.id === s.draft.savedId) : undefined;
    const q: SavedQuote = {
      id: existing?.id ?? uid(),
      createdAt: existing?.createdAt ?? now(),
      updatedAt: now(),
      createdBy: existing?.createdBy ?? who(),
      client,
      inputs: JSON.parse(JSON.stringify(s.draft.inputs)),
      result,
    };
    const quotes = existing ? s.quotes.map((x) => (x.id === q.id ? q : x)) : [q, ...s.quotes];
    set({ quotes, draft: { ...s.draft, client, savedId: q.id } });
    return q.id;
  },
  openQuote(id: string) {
    const q = get().quotes.find((x) => x.id === id);
    if (!q) return;
    const d = defaultInputs();
    set({
      draft: {
        inputs: {
          ...d,
          ...q.inputs,
          building: { ...d.building, ...q.inputs.building },
          outside: { ...d.outside, ...q.inputs.outside },
        },
        client: { ...q.client },
        savedId: q.id,
      },
    });
  },
  duplicateQuote(id: string) {
    const s = get();
    const q = s.quotes.find((x) => x.id === id);
    if (!q) return;
    const copy: SavedQuote = {
      ...JSON.parse(JSON.stringify(q)),
      id: uid(),
      createdAt: now(),
      updatedAt: now(),
      createdBy: who(),
      client: { ...q.client, name: (q.client.name || "Quote") + " (copy)" },
    };
    set({ quotes: [copy, ...s.quotes] });
  },
  deleteQuote(id: string) {
    const s = get();
    set({
      quotes: s.quotes.filter((x) => x.id !== id),
      ...(s.draft.savedId === id ? { draft: { ...s.draft, savedId: null } } : {}),
    });
  },

  /* ---------- catalogue (admin) ---------- */
  setRate(itemId: string, optionId: string, rate: number) {
    const o = get().catalogue[itemId]?.options.find((x) => x.id === optionId);
    if (!o || !Number.isFinite(rate) || rate < 0 || rate === o.rate) return;
    updateItem(
      itemId,
      (it) => ({
        ...it,
        options: it.options.map((x) => (x.id === optionId ? { ...x, rate, source: { name: `Typed in by ${who()}`, at: now() } } : x)),
      }),
      [logChange(itemId, optionId, o.rate, rate, "Typed in")],
    );
  },
  /** Use the middle of the shop prices found as our rate for this brand. */
  applyFoundPrice(itemId: string, optionId: string, rate: number, count: number) {
    const o = get().catalogue[itemId]?.options.find((x) => x.id === optionId);
    if (!o || !Number.isFinite(rate) || rate < 0) return;
    updateItem(
      itemId,
      (it) => ({
        ...it,
        options: it.options.map((x) => (x.id === optionId ? { ...x, rate, basis: { kind: "found" as const, by: who(), at: now(), count } } : x)),
      }),
      [logChange(itemId, optionId, o.rate, rate, `From ${count} shop price${count === 1 ? "" : "s"}`)],
    );
  },

  /* ---------- prices found at shops ---------- */
  /** Record a shop price. Pass newBrand to add a brand the list does not have yet. */
  addFinding(f: { itemId: string; optionId?: string; newBrand?: string; price: number; shop: string; place: string; note: string }) {
    const s = get();
    const item = s.catalogue[f.itemId];
    if (!item || !(f.price > 0)) return;
    let optionId = f.optionId ?? "";
    let catalogue = s.catalogue;
    if (f.newBrand?.trim()) {
      const label = f.newBrand.trim();
      const same = item.options.find((o) => o.label.toLowerCase() === label.toLowerCase());
      if (same) optionId = same.id;
      else {
        optionId = label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) || "opt";
        while (item.options.some((x) => x.id === optionId)) optionId += "x";
        catalogue = {
          ...catalogue,
          [f.itemId]: { ...item, options: [...item.options, { id: optionId, label, rate: f.price, low: f.price, high: f.price, source: { name: "No online price yet (copied from shop)", at: now() } }] },
        };
      }
    }
    if (!catalogue[f.itemId].options.some((o) => o.id === optionId)) return;
    const finding: Finding = { id: uid(), itemId: f.itemId, optionId, price: f.price, shop: f.shop.trim(), place: f.place.trim(), note: f.note.trim(), by: who(), at: now() };
    set({ catalogue, findings: [finding, ...s.findings] });
  },
  removeFinding(id: string) {
    set({ findings: get().findings.filter((x) => x.id !== id) });
  },
  setRange(itemId: string, optionId: string, low: number, high: number) {
    updateItem(itemId, (it) => ({
      ...it,
      options: it.options.map((x) => (x.id === optionId ? { ...x, low, high } : x)),
    }));
  },
  setLabel(itemId: string, optionId: string, label: string) {
    updateItem(itemId, (it) => ({
      ...it,
      options: it.options.map((x) => (x.id === optionId ? { ...x, label } : x)),
    }));
  },
  addOption(itemId: string, o: Omit<CatOption, "id">) {
    const item = get().catalogue[itemId];
    if (!item) return;
    let id = o.label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) || "opt";
    while (item.options.some((x) => x.id === id)) id += "x";
    updateItem(itemId, (it) => ({ ...it, options: [...it.options, { ...o, id }] }), [
      logChange(itemId, id, null, o.rate, "Option added: " + o.label),
    ]);
  },
  removeOption(itemId: string, optionId: string) {
    const item = get().catalogue[itemId];
    const o = item?.options.find((x) => x.id === optionId);
    if (!item || !o || item.options.length <= 1) return;
    const rest = item.options.filter((x) => x.id !== optionId);
    updateItem(
      itemId,
      (it) => ({
        ...it,
        options: rest,
        packageDefaults: it.packageDefaults.map((d) => (d === optionId ? rest[0].id : d)),
      }),
      [logChange(itemId, optionId, o.rate, null, "Option removed: " + o.label)],
    );
  },
  setPackageDefault(itemId: string, pkg: PackageIndex, optionId: string) {
    updateItem(itemId, (it) => {
      const pd = [...it.packageDefaults];
      pd[pkg] = optionId;
      return { ...it, packageDefaults: pd };
    });
  },
  addItem(item: Omit<CatItem, "custom">) {
    const s = get();
    let id = item.id;
    while (s.catalogue[id]) id += "x";
    const it: CatItem = { ...item, id, custom: true };
    set({
      catalogue: { ...s.catalogue, [id]: it },
      history: [logChange(id, it.options[0].id, null, it.options[0].rate, "Item added: " + it.name), ...s.history],
    });
  },
  removeItem(itemId: string) {
    const s = get();
    const it = s.catalogue[itemId];
    if (!it?.custom) return;
    const { [itemId]: _gone, ...rest } = s.catalogue;
    void _gone;
    set({
      catalogue: rest,
      history: [logChange(itemId, it.options[0]?.id ?? "", it.options[0]?.rate ?? null, null, "Item removed: " + it.name), ...s.history],
    });
  },
  restoreItem(itemId: string) {
    const seed = seedCatalogue()[itemId];
    const cur = get().catalogue[itemId];
    if (!seed || !cur) return;
    const changes: RateChange[] = [];
    for (const o of seed.options) {
      const c = cur.options.find((x) => x.id === o.id);
      if (!c) changes.push(logChange(itemId, o.id, null, o.rate, "Restored option: " + o.label));
      else if (c.rate !== o.rate) changes.push(logChange(itemId, o.id, c.rate, o.rate, "Restore default"));
    }
    for (const c of cur.options)
      if (!seed.options.some((o) => o.id === c.id)) changes.push(logChange(itemId, c.id, c.rate, null, "Removed on restore: " + c.label));
    updateItem(itemId, () => seed, changes);
  },

  /* ---------- model settings (admin) ---------- */
  setModel<K extends keyof Model>(key: K, value: Model[K]) {
    set({ model: { ...get().model, [key]: value } });
  },
  restoreModel() {
    set({ model: seedModel() });
  },

  /* ---------- research ---------- */
  setResearch(itemId: string, patch: Partial<Pick<ResearchStatus, "done" | "notes">>) {
    const s = get();
    const cur = s.researchStatus[itemId] ?? { done: false, notes: "", by: "", at: "" };
    set({ researchStatus: { ...s.researchStatus, [itemId]: { ...cur, ...patch, by: who(), at: now() } } });
  },
  addResearchItem(group: string, title: string, detail: string) {
    const s = get();
    const id = "r" + uid();
    const exists = s.research.some((g) => g.group === group);
    const research = exists
      ? s.research.map((g) => (g.group === group ? { ...g, items: [...g.items, { id, title, detail }] } : g))
      : [...s.research, { group, items: [{ id, title, detail }] }];
    set({ research });
  },
  removeResearchItem(itemId: string) {
    const s = get();
    set({ research: s.research.map((g) => ({ ...g, items: g.items.filter((i) => i.id !== itemId) })) });
  },

  /* ---------- settings ---------- */
  setCompany(patch: Partial<Company>) {
    set({ company: { ...get().company, ...patch } });
  },
  setProfile(patch: Partial<Profile>) {
    set({ profile: { ...get().profile, ...patch } });
  },

  /* ---------- backup / share ---------- */
  exportData(): string {
    const s = get();
    return JSON.stringify({ app: "house-pricing-desk", version: 1, exportedAt: now(), data: s }, null, 1);
  },
  /** parts: which slices to bring in. Profile and the open draft are never overwritten. */
  importData(json: string, parts: Key[]): string[] {
    const parsed = JSON.parse(json);
    if (parsed?.app !== "house-pricing-desk" || !parsed.data) throw new Error("This is not a House Pricing Desk export file.");
    const patch: Partial<AppState> = {};
    const done: string[] = [];
    for (const k of parts) {
      if (k === "profile" || k === "draft") continue;
      if (k === "findings" && Array.isArray(parsed.data.findings)) {
        // Shop prices are added to ours, never replaced, so nobody's work is lost.
        const have = new Set((patch.findings ?? get().findings).map((x) => x.id));
        const add = (parsed.data.findings as Finding[]).filter((x) => !have.has(x.id));
        patch.findings = [...add, ...(patch.findings ?? get().findings)].sort((a, b) => b.at.localeCompare(a.at));
        done.push(k);
      } else if (parsed.data[k] !== undefined) {
        (patch as Record<string, unknown>)[k] = parsed.data[k];
        done.push(k);
      }
    }
    set(patch);
    return done;
  },
  resetAll() {
    for (const k of KEYS) localStorage.removeItem(PREFIX + k);
    state = null;
    emit();
  },
};

/** Catalogue items in seed order, team-added items last. */
export function orderedItems(cat: Catalogue): CatItem[] {
  const seen = new Set<string>();
  const out: CatItem[] = [];
  for (const id of SEED_ORDER)
    if (cat[id]) {
      out.push(cat[id]);
      seen.add(id);
    }
  for (const it of Object.values(cat)) if (!seen.has(it.id)) out.push(it);
  return out;
}

/** Has this item been changed from the seed? */
let SEED_CAT: Catalogue | null = null;
export function seedItem(id: string): CatItem | undefined {
  if (!SEED_CAT) SEED_CAT = seedCatalogue();
  return SEED_CAT[id];
}

export function itemChanged(it: CatItem): boolean {
  if (it.custom) return false;
  const seed = seedItem(it.id);
  if (!seed) return false;
  if (seed.packageDefaults.join() !== it.packageDefaults.join()) return true;
  if (seed.options.length !== it.options.length) return true;
  return it.options.some((o) => {
    const so = seed.options.find((x) => x.id === o.id);
    return !so || so.rate !== o.rate || so.low !== o.low || so.high !== o.high || so.label !== o.label;
  });
}

/**
 * The catalogue as quotes see it: a brand's price is the middle of the shop prices the team
 * found (market price), or the online price when nobody has checked it yet.
 */
export function pricedCatalogue(cat: Catalogue, findings: Finding[]): Catalogue {
  if (!findings.length) return cat;
  const out: Catalogue = {};
  for (const it of Object.values(cat)) {
    const mine = findings.filter((f) => f.itemId === it.id);
    out[it.id] = mine.length
      ? {
          ...it,
          options: it.options.map((o) => {
            const st = priceStats(mine.filter((f) => f.optionId === o.id).map((f) => f.price));
            return st ? { ...o, rate: st.middle } : o;
          }),
        }
      : it;
  }
  return out;
}

/** App state with market prices applied. Use for quotes, packages and price lists. */
export function usePriced(): AppState {
  const s = useApp();
  return useMemo(() => ({ ...s, catalogue: pricedCatalogue(s.catalogue, s.findings) }), [s]);
}
