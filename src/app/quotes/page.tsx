"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageTitle, toast } from "@/components/ui";
import { actions, useApp, useHydrated } from "@/lib/store";
import { FLOOR_LABELS, PACKAGES } from "@/lib/pricing";
import { dateFmt, inr, lakh, num } from "@/lib/format";

export default function SavedQuotes() {
  const s = useApp();
  const hydrated = useHydrated();
  const router = useRouter();
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const list = s.quotes.filter(
    (x) =>
      !term ||
      [x.client.name, x.client.phone, x.client.address, x.client.notes, x.createdBy, PACKAGES[x.inputs.pkg]].some((f) => f?.toLowerCase().includes(term)),
  );

  return (
    <div>
      <PageTitle
        title="Saved quotes"
        sub={hydrated ? `${s.quotes.length} saved on this device` : " "}
        right={
          <Link
            href="/quote"
            className="btn btn-primary"
            onClick={() => actions.newQuote()}
          >
            New quote
          </Link>
        }
      />
      <input className="inp mb-4" type="search" placeholder="Search by client, phone, address, notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search quotes" />
      {hydrated && list.length === 0 && (
        <div className="card p-6 text-center text-muted">{s.quotes.length ? "No quotes match your search." : "No saved quotes yet. Make a quote and press Save quote."}</div>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {hydrated &&
          list.map((x) => {
            const b = x.inputs.building;
            return (
              <li key={x.id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg">{x.client.name || "Unnamed client"}</h2>
                    <p className="text-sm text-muted">
                      {[x.client.phone, x.client.address].filter(Boolean).join(" · ") || "No contact details"}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="tnum font-display text-xl font-extrabold text-steel">{inr(x.result.perSqft)}</div>
                    <div className="text-xs text-muted">per sq ft</div>
                  </div>
                </div>
                <p className="mt-2 text-sm">
                  {FLOOR_LABELS[b.floors - 1]}, {num(b.plinth)} sq ft plinth · {PACKAGES[x.inputs.pkg]} · roof-to-roof{" "}
                  <strong className="tnum">{lakh(x.result.total)}</strong> · client total <strong className="tnum">{lakh(x.result.grandTotal)}</strong>
                </p>
                {x.client.notes && <p className="mt-1 line-clamp-2 text-sm text-muted">{x.client.notes}</p>}
                <p className="mt-1 text-xs text-muted">
                  By {x.createdBy} · {dateFmt(x.updatedAt)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    className="btn btn-primary btn-sm flex-1"
                    onClick={() => {
                      actions.openQuote(x.id);
                      router.push("/quote");
                    }}
                  >
                    Open
                  </button>
                  <button
                    className="btn btn-sm flex-1"
                    onClick={() => {
                      actions.duplicateQuote(x.id);
                      toast("Copy made");
                    }}
                  >
                    Duplicate
                  </button>
                  <button
                    className="btn btn-sm flex-1"
                    onClick={() => {
                      if (confirm(`Delete the quote for ${x.client.name || "this client"}?`)) actions.deleteQuote(x.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
      </ul>
      <p className="mt-4 text-xs text-muted">Saved prices are the figures at save time. Opening a quote recalculates it with today&apos;s rates.</p>
    </div>
  );
}
