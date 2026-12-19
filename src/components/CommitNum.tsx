"use client";
import { useState } from "react";

/** Number box that saves on Enter or when you tap away (so history logs one change, not every keystroke). Esc cancels. */
export function CommitNum({ value, onCommit, ariaLabel, className = "" }: { value: number; onCommit: (v: number) => void; ariaLabel: string; className?: string }) {
  const [txt, setTxt] = useState<string | null>(null);
  const commit = () => {
    if (txt == null) return;
    const v = parseFloat(txt);
    setTxt(null);
    if (Number.isFinite(v) && v >= 0 && v !== value) onCommit(v);
  };
  return (
    <input
      type="number"
      inputMode="decimal"
      step="any"
      min={0}
      aria-label={ariaLabel}
      className={"inp text-right " + className}
      value={txt ?? String(value)}
      onFocus={(e) => {
        setTxt(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => setTxt(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setTxt(null);
          setTimeout(() => (e.target as HTMLInputElement).blur());
        }
      }}
    />
  );
}
