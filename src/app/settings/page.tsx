"use client";
import { useRef, useState } from "react";
import { Check, PageTitle, Section, Segmented, TextField, toast } from "@/components/ui";
import { CommitNum } from "@/components/CommitNum";
import { MODEL_DOCS } from "@/lib/seed";
import { FLOOR_LABELS } from "@/lib/pricing";
import type { Model } from "@/lib/types";
import { actions, useApp, useHydrated, type AppState } from "@/lib/store";
import { download } from "@/lib/exporters";
import type { Role } from "@/lib/types";

/** Shrinks an uploaded logo to at most 256 px so it fits in browser storage. */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 256 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Could not read that image"));
    img.src = url;
  });
}

const PARTS: { keys: (keyof AppState)[]; label: string }[] = [
  { keys: ["findings"], label: "Shop prices the team found (added to yours, nothing is lost)" },
  { keys: ["catalogue", "model", "history"], label: "Our prices, brands, packages and material amounts (replaces yours)" },
  { keys: ["quotes"], label: "Saved quotes (replaces the quotes on this device)" },
  { keys: ["research", "researchStatus"], label: "Other things to find out: ticks and notes" },
  { keys: ["company"], label: "Company details and logo" },
];

export default function Settings() {
  const s = useApp();
  const hydrated = useHydrated();
  const admin = s.profile.role === "admin";
  const c = s.company;
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [parts, setParts] = useState<boolean[]>([true, true, false, true, true]);

  return (
    <div className={"max-w-3xl space-y-4 " + (hydrated ? "" : "opacity-0")}>
      <PageTitle title="Settings" />

      <Section title="You">
        <div className="space-y-3">
          <TextField
            label="Your name (shown on rate changes, quotes and research ticks)"
            value={s.profile.name}
            onChange={(v) => actions.setProfile({ name: v })}
            placeholder="e.g. Site engineer name"
          />
          <div>
            <span className="mb-1 block text-sm font-medium">Role on this device</span>
            <Segmented<Role>
              label="Role"
              value={s.profile.role}
              onChange={(v) => actions.setProfile({ role: v })}
              options={[
                { value: "admin", label: "Admin" },
                { value: "member", label: "Member" },
              ]}
            />
            <p className="mt-1 text-xs text-muted">
              Admins set our prices and packages. Members write down shop prices and make quotes. This app has no server, so this is a convenience, not a lock.
            </p>
          </div>
        </div>
      </Section>

      <Section title="Company (used on PDFs)">
        <fieldset disabled={!admin} className="space-y-3 disabled:opacity-70">
          <TextField label="Company name" value={c.name} onChange={(v) => actions.setCompany({ name: v })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Phone" type="tel" value={c.phone} onChange={(v) => actions.setCompany({ phone: v })} />
            <TextField label="GSTIN" value={c.gstin} onChange={(v) => actions.setCompany({ gstin: v.toUpperCase() })} />
          </div>
          <TextField label="Address" value={c.address} onChange={(v) => actions.setCompany({ address: v })} />
          <div>
            <span className="mb-1 block text-sm font-medium">Logo</span>
            <div className="flex flex-wrap items-center gap-3">
              {c.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logo} alt="Company logo" className="h-16 w-16 rounded border border-line bg-white object-contain" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded border border-dashed border-line text-xs text-muted">No logo</span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    actions.setCompany({ logo: await resizeLogo(f) });
                    toast("Logo saved");
                  } catch (err) {
                    alert((err as Error).message);
                  }
                }}
              />
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                Upload logo
              </button>
              {c.logo && (
                <button type="button" className="btn btn-ghost" onClick={() => actions.setCompany({ logo: "" })}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </fieldset>
        {!admin && <p className="mt-2 text-xs text-muted">Only admins can change company details.</p>}
      </Section>

      <Section title="Share with your team">
        <p className="mb-3 text-sm">
          Everything is saved in this browser only. Team members export their file and send it on WhatsApp; the admin imports it, and their shop prices are added. The admin
          then exports and sends the file back, so everyone has the same prices.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-primary"
            onClick={() => {
              const d = new Date().toISOString().slice(0, 10);
              download(`pricing-desk-${d}.json`, actions.exportData(), "application/json");
            }}
          >
            Export all data
          </button>
          <button className="btn" onClick={() => importRef.current?.click()}>
            Import a file
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const keys = PARTS.filter((_, i) => parts[i]).flatMap((p) => p.keys);
              if (!keys.length) return alert("Tick at least one thing to import.");
              if (!confirm("Importing replaces the ticked data on this device. Continue?")) return;
              try {
                const done = actions.importData(await f.text(), keys);
                toast(done.length ? "Imported" : "Nothing to import in that file");
              } catch (err) {
                alert((err as Error).message);
              }
            }}
          />
        </div>
        <fieldset className="mt-3">
          <legend className="mb-1 text-sm font-medium">When importing, bring in:</legend>
          {PARTS.map((p, i) => (
            <Check key={p.label} label={p.label} checked={parts[i]} onChange={(v) => setParts(parts.map((x, j) => (j === i ? v : x)))} />
          ))}
        </fieldset>
      </Section>

      <Materials s={s} admin={admin} />

      <Section title="Start over">
        <p className="mb-3 text-sm text-muted">Clears all prices, quotes, notes and settings on this device and loads the starting estimates again. Export first if unsure.</p>
        <button
          className="btn"
          onClick={() => {
            if (confirm("Delete all data on this device and start from the defaults?") && confirm("Are you sure? This cannot be undone.")) {
              actions.resetAll();
              toast("Reset to defaults");
            }
          }}
        >
          Reset everything
        </button>
      </Section>
    </div>
  );
}

/** Amounts per sq ft and business numbers behind every price. Rarely changed. */
function Materials({ s, admin }: { s: AppState; admin: boolean }) {
  const K = s.model;
  return (
    <section className="card">
      <details>
        <summary className="flex min-h-14 items-center justify-between gap-3 p-4">
          <span>
            <span className="block font-display text-lg">How much material, and our margin</span>
            <span className="block text-sm text-muted">Advanced. How many bags, kg and bricks per sq ft, and our profit and GST.</span>
          </span>
          <span className="text-sm font-semibold text-steel">Show</span>
        </summary>
        <div className="border-t border-line p-4">
          <p className="mb-3 text-sm text-muted">These came from a detailed bill of quantities for a 30 × 65 ft G+1 house in Deoria. Change them only if an engineer has checked.</p>
          <ul className="divide-y divide-line">
            {MODEL_DOCS.map((d) => {
              const v = K[d.key];
              return (
                <li key={d.key} className="py-3">
                  <div className="font-medium">{d.label}</div>
                  {d.note && <div className="text-sm text-muted">{d.note}</div>}
                  <div className="mt-2">
                    {Array.isArray(v) ? (
                      <div className="grid grid-cols-5 gap-1">
                        {v.map((x, i) => (
                          <label key={i} className="block text-center text-xs text-muted">
                            {FLOOR_LABELS[i]}
                            {admin ? (
                              <CommitNum
                                value={x}
                                ariaLabel={`${d.label} ${FLOOR_LABELS[i]}`}
                                className="w-full"
                                onCommit={(n) => {
                                  const arr = [...v];
                                  arr[i] = n;
                                  actions.setModel(d.key, arr as Model[typeof d.key]);
                                }}
                              />
                            ) : (
                              <span className="block text-base text-fg">{x}</span>
                            )}
                          </label>
                        ))}
                      </div>
                    ) : admin ? (
                      <CommitNum value={v} onCommit={(n) => actions.setModel(d.key, n as Model[typeof d.key])} ariaLabel={d.label} className="w-32" />
                    ) : (
                      <span className="font-semibold">{v.toLocaleString("en-IN")}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {admin && (
            <button className="btn mt-3" onClick={() => confirm("Put all these numbers back to the starting values?") && actions.restoreModel()}>
              Put back the starting values
            </button>
          )}
        </div>
      </details>
    </section>
  );
}
