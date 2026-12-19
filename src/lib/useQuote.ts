"use client";
import { useMemo } from "react";
import { addons, calc } from "./pricing";
import type { AppState } from "./store";

/** Everything the quote screens need, computed from the current draft. */
export function useQuoteResult(s: AppState) {
  const { inputs } = s.draft;
  const { catalogue: cat, model: K } = s;
  return useMemo(() => {
    const b = inputs.building;
    const main = calc(b, inputs.pkg, inputs.overrides, cat, K);
    const withF = b.foundation ? main : calc({ ...b, foundation: true }, inputs.pkg, inputs.overrides, cat, K);
    const withoutF = b.foundation ? calc({ ...b, foundation: false }, inputs.pkg, inputs.overrides, cat, K) : main;
    const out = addons(inputs.outside, inputs.pkg, inputs.overrides, cat, K);
    const grand = main.total + out.total + out.approvals + out.registration;
    return { main, withF, withoutF, out, grand };
  }, [inputs, cat, K]);
}

export type QuoteResult = ReturnType<typeof useQuoteResult>;
