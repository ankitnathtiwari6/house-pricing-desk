const fmt0 = (n: number) => Math.round(n).toLocaleString("en-IN");

/** ₹1,23,456 */
export const inr = (n: number) => (n < 0 ? "−₹" : "₹") + fmt0(Math.abs(n));

/** ₹37.28 L */
export const lakh = (n: number) => "₹" + (n / 1e5).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " L";

/** Rate display: keeps decimals for small rates such as ₹6.5 / brick. */
export const rateFmt = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: n < 100 && n % 1 ? 2 : 0 });

/** Quantity: whole numbers when large, up to 2 decimals otherwise. */
export const qtyFmt = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: n >= 100 ? 0 : n >= 10 ? 1 : 2 });

export const num = (n: number) => fmt0(n);

/** Plain-text money for PDFs (standard PDF fonts have no ₹ glyph). */
export const rs = (n: number) => "Rs " + fmt0(n);
export const rsLakh = (n: number) =>
  "Rs " + (n / 1e5).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " L";

export const dateFmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const dayFmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "item";
