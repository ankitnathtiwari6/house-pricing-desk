import seed from "@/data/seed.json";
import type { CatItem, Catalogue, Model, ResearchGroup } from "./types";

/** Catalogue from the seed file, with each option's seed rate kept as defaultRate. */
export function seedCatalogue(): Catalogue {
  const out: Catalogue = {};
  for (const it of seed.catalogue as unknown as CatItem[]) {
    out[it.id] = {
      ...it,
      packageDefaults: [...it.packageDefaults],
      options: it.options.map((o) => ({ ...o, defaultRate: o.rate })),
    };
  }
  return out;
}

/** Item order as in the seed (also used for sorting team-added items last). */
export const SEED_ORDER: string[] = (seed.catalogue as { id: string }[]).map((x) => x.id);

export function seedModel(): Model {
  return JSON.parse(JSON.stringify(seed.modelDefaults)) as Model;
}

export const MODEL_DOCS = seed.modelSettingDocs as { key: keyof Model; label: string; note: string }[];

export function seedResearch(): ResearchGroup[] {
  return JSON.parse(JSON.stringify(seed.research)) as ResearchGroup[];
}
