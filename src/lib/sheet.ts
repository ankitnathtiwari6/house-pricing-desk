import type { UIEvent } from "react";

/**
 * For a full-screen spreadsheet box: when the user scrolls down inside it, glide the page so the
 * sheet fills the screen; when they scroll back up, leave room for the header, which comes back.
 */
const lastTop = new WeakMap<Element, number>();
export function fitSheet(e: UIEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  const y = el.scrollTop;
  const d = y - (lastTop.get(el) ?? 0);
  lastTop.set(el, y);
  if (Math.abs(d) < 2) return;
  if (d < 0 && y >= el.scrollHeight - el.clientHeight - 1) return; // the sheet grew; the user did not scroll up
  const top = el.getBoundingClientRect().top;
  if (d > 0 && top > 1) window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
  if (d < 0) {
    const hdr = document.querySelector("header")?.offsetHeight ?? 0;
    if (top < hdr - 1) window.scrollTo({ top: window.scrollY + top - hdr, behavior: "smooth" });
  }
}
