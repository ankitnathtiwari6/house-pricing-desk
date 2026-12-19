"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp, useHydrated } from "@/lib/store";

/** The three steps, in the order the team works. */
const STEPS = [
  { href: "/prices", n: 1, label: "Find prices", short: "Prices" },
  { href: "/packages", n: 2, label: "Make packages", short: "Packages" },
  { href: "/quote", n: 3, label: "Price a house", short: "Quote" },
];
const MORE = [
  { href: "/quotes", label: "Saved" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const s = useApp();
  const hydrated = useHydrated();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const wide = active("/prices") || active("/packages") || active("/quote");
  const hidden = useHideOnScroll();
  const router = useRouter();
  // Load the three step pages in the background, so switching between them is instant even the first time.
  useEffect(() => {
    for (const x of [...STEPS, ...MORE]) router.prefetch(x.href);
  }, [router]);
  const hdr = useRef<HTMLElement>(null);

  // Tell the page how much room the header takes right now (0 when hidden), so the price sheet can fill the rest.
  useEffect(() => {
    const el = hdr.current;
    if (!el) return;
    const apply = () => document.documentElement.style.setProperty("--hdr-now", hidden ? "0px" : `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hidden]);

  return (
    <>
      <header
        ref={hdr}
        className={"hdr no-print sticky top-0 z-40 border-b border-line bg-white " + (hidden ? "-translate-y-full" : "")}
      >
        <div className={"mx-auto flex flex-wrap items-center gap-x-2 px-3 sm:px-4 " + (wide ? "max-w-7xl" : "max-w-6xl")}>
          <Link href="/" className="flex h-12 min-w-0 flex-1 items-center gap-2 md:h-14 md:flex-none">
            {hydrated && s.company.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.company.logo} alt="" className="h-8 w-8 rounded object-contain" />
            ) : (
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
                <path d="M4 15 16 5l12 10" fill="none" stroke="#b23a1f" strokeWidth="3" strokeLinejoin="round" />
                <rect x="8" y="15" width="16" height="12" fill="none" stroke="#1f4e63" strokeWidth="2.5" />
              </svg>
            )}
            <span className="truncate font-display text-base sm:text-lg">House Pricing Desk</span>
          </Link>
          <div className="flex shrink-0 md:hidden">
            {MORE.map((x) => (
              <Link
                key={x.href}
                href={x.href}
                aria-current={active(x.href) ? "page" : undefined}
                className={"flex h-11 items-center rounded-lg px-2 text-sm " + (active(x.href) ? "font-semibold text-brick" : "text-muted")}
              >
                {x.label}
              </Link>
            ))}
          </div>
          <nav aria-label="Main" className="-mx-1 grid w-full grid-cols-3 gap-1 pb-1.5 md:ml-auto md:flex md:w-auto md:pb-0">
            {STEPS.map((x) => (
              <Link
                key={x.href}
                href={x.href}
                aria-current={active(x.href) ? "page" : undefined}
                className={
                  "flex h-10 items-center justify-center gap-1.5 rounded-lg px-1.5 text-[15px] font-semibold md:h-11 md:justify-start md:px-2.5 " +
                  (active(x.href) ? "bg-brick-soft text-brick" : "text-fg hover:bg-bg2")
                }
              >
                <span
                  className={
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold " +
                    (active(x.href) ? "bg-brick text-white" : "border border-line text-muted")
                  }
                >
                  {x.n}
                </span>
                <span className="md:hidden">{x.short}</span>
                <span className="hidden md:inline">{x.label}</span>
              </Link>
            ))}
            {MORE.map((x) => (
              <Link
                key={x.href}
                href={x.href}
                aria-current={active(x.href) ? "page" : undefined}
                className={
                  "hidden h-11 shrink-0 items-center rounded-lg px-2.5 text-[15px] md:flex " +
                  (active(x.href) ? "bg-brick-soft font-semibold text-brick" : "text-muted hover:bg-bg2")
                }
              >
                {x.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {/* The price sheet uses the whole screen width, like a spreadsheet. */}
      <main className={"mx-auto w-full flex-1 px-3 sm:px-4 " + (wide ? "max-w-7xl py-3 sm:py-4" : "max-w-6xl py-5 sm:py-8")}>{children}</main>
      <footer className={"no-print mx-auto w-full px-4 pb-6 text-xs text-muted " + (wide ? "max-w-7xl" : "max-w-6xl")}>
        Saved in this browser only. To share with the team, use Settings → Export.
        {hydrated && s.profile.role === "member" && " Member mode: you can add shop prices, but not change our rates."}
      </footer>
    </>
  );
}

/**
 * Hide the header while the user scrolls down, bring it back as soon as they scroll up.
 * Listens to the page and to any box that scrolls inside it (like the price sheet).
 */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const last = new WeakMap<object, number>([[document, window.scrollY]]);
    const onScroll = (e: Event) => {
      const page = e.target === document;
      const el = page ? document.documentElement : (e.target as Element);
      const key: object = page ? document : el;
      const y = page ? window.scrollY : el.scrollTop;
      const prev = last.get(key) ?? 0;
      last.set(key, y);
      if (page && y < 40) return setHidden(false);
      const d = y - prev;
      if (Math.abs(d) < 4) return; // sideways scrolling, or a tiny jitter
      // A box that grew while scrolled to its end moves up by itself; that is not the user scrolling up.
      if (d < 0 && y >= el.scrollHeight - el.clientHeight - 1) return;
      setHidden(d > 0);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return hidden;
}
