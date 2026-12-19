"use client";
import { useId, useState, type ReactNode } from "react";

/** Number input that lets people clear the box while typing. */
export function NumField({
  label,
  value,
  onChange,
  step,
  min = 0,
  max,
  suffix,
  hint,
  disabled,
  className = "",
  ariaLabel,
}: {
  label?: ReactNode;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const id = useId();
  const [txt, setTxt] = useState<string | null>(null);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium mb-1">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className={"inp text-right" + (suffix ? " pr-14" : "")}
          value={txt ?? (Number.isFinite(value) ? String(value) : "")}
          step={step ?? "any"}
          min={min}
          max={max}
          disabled={disabled}
          aria-label={ariaLabel}
          onFocus={(e) => {
            setTxt(String(value));
            e.currentTarget.select();
          }}
          onBlur={() => setTxt(null)}
          onChange={(e) => {
            setTxt(e.target.value);
            const v = parseFloat(e.target.value);
            onChange(Number.isFinite(v) ? Math.max(min, max != null ? Math.min(max, v) : v) : 0);
          }}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{suffix}</span>
        )}
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  multiline,
  className = "",
  onBlur,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
  onBlur?: () => void;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-1">
        {label}
      </label>
      {multiline ? (
        <textarea id={id} className="inp" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
      ) : (
        <input id={id} type={type} className="inp" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
      )}
    </div>
  );
}

export function Check({
  label,
  checked,
  onChange,
  className = "",
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  return (
    <label className={"flex items-center gap-3 min-h-11 cursor-pointer select-none " + className}>
      <input type="checkbox" className="check" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-[15px]">{label}</span>
    </label>
  );
}

export function SelectField<T extends string | number>({
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  label: ReactNode;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-1">
        {label}
      </label>
      <select
        id={id}
        className="inp"
        value={String(value)}
        onChange={(e) => {
          const o = options.find((x) => String(x.value) === e.target.value);
          if (o) onChange(o.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-lg border border-line bg-bg2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={
              "min-h-11 rounded-md px-1 text-sm font-semibold transition-colors " +
              (on ? "bg-brick text-white shadow-sm" : "text-fg hover:bg-card")
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({ title, children, right, className = "" }: { title: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={"card p-4 " + className}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-4 sm:rounded-b-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl">{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
/** Small "Copied" / "Saved" note at the bottom of the screen. */
export function toast(msg: string) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.setAttribute("role", "status");
    el.className = "fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-fg px-4 py-3 text-sm font-semibold text-bg shadow-lg transition-opacity";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el && (el.style.opacity = "0"), 2200);
}

/** Whole-number counter with big − and + buttons: easy on a phone. */
export function Stepper({ label, value, onChange, min = 0, max = 30, step = 1, unit }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <div className="flex h-11 items-stretch overflow-hidden rounded-lg border border-line bg-white">
        <button type="button" className="w-11 shrink-0 text-xl text-steel hover:bg-bg2 disabled:opacity-30" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - step)}>
          −
        </button>
        <output className="tnum flex flex-1 items-center justify-center border-x border-line text-[17px] font-semibold" aria-live="polite" aria-label={label}>
          {value}
          {unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
        </output>
        <button type="button" className="w-11 shrink-0 text-xl text-steel hover:bg-bg2 disabled:opacity-30" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + step)}>
          +
        </button>
      </div>
    </div>
  );
}
