"use client";
import Link from "next/link";
import { useMemo } from "react";
import { usePriced, useHydrated, orderedItems } from "@/lib/store";
import { PACKAGES, slabTable } from "@/lib/pricing";
import { TARGET } from "@/lib/discover";
import { num } from "@/lib/format";

export default function Home() {
  const s = usePriced();
  const hydrated = useHydrated();
  const items = orderedItems(s.catalogue).filter((it) => !it.ref);
  const checked = items.filter((it) => s.findings.filter((f) => f.itemId === it.id).length >= TARGET).length;
  const t = useMemo(() => slabTable(1200, s.catalogue, s.model, true), [s.catalogue, s.model]);

  return (
    <div className={"mx-auto max-w-3xl " + (hydrated ? "" : "opacity-0")}>
      <h1 className="text-3xl sm:text-4xl">How we price a house</h1>
      <p className="mt-2 text-lg text-muted">Three steps, in this order. First we collect real prices, then we build packages from them, then we quote.</p>

      <ol className="mt-6 space-y-4">
        <Step
          n={1}
          href="/prices"
          title="Find prices"
          text={`Ask shops and dealers what cement, steel, tiles and the rest really cost. Write each price down. Every item needs ${TARGET} prices.`}
          status={
            <>
              <strong>
                {checked} of {items.length}
              </strong>{" "}
              items checked
              <span className="mt-2 block h-2 overflow-hidden rounded-full bg-bg2">
                <span className="block h-full rounded-full bg-ok" style={{ width: `${(checked / Math.max(1, items.length)) * 100}%` }} />
              </span>
            </>
          }
        />
        <Step
          n={2}
          href="/packages"
          title="Make packages"
          text="Decide which brand goes into Basic, Standard, Premium and Luxury. The price per sq ft for each package comes out of that."
          status={
            <span className="tnum">
              G+1 today: {PACKAGES.map((p, i) => `${p} ₹${num(t.rows[i][1])}`).join(" · ")}
            </span>
          }
        />
        <Step
          n={3}
          href="/quote"
          title="Price a house"
          text="Start from a package, then change what the client wants: rooms, ceiling height, foundation, brands, items. The price per sq ft moves with each change, and the quote shows why. Share it as a PDF or on WhatsApp."
          status={<>{s.quotes.length} quotes saved</>}
        />
      </ol>

      {checked < items.length && (
        <p className="mt-6 rounded-lg border border-line bg-white p-4 text-sm">
          <strong>About today&apos;s prices: </strong>
          the prices in the app now are starting estimates from our first price sheet. Nobody has checked them at a shop yet. Every price says where it came from, so you can always see
          which ones have been checked.
        </p>
      )}
    </div>
  );
}

function Step({ n, href, title, text, status }: { n: number; href: string; title: string; text: string; status: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="card flex gap-4 p-4 hover:border-brick sm:p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brick font-display text-lg text-white">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl">{title}</span>
          <span className="mt-1 block">{text}</span>
          <span className="mt-3 block text-sm text-muted">{status}</span>
        </span>
      </Link>
    </li>
  );
}
