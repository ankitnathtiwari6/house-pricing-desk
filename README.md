# House Pricing Desk

Price house construction jobs **roof to roof** (₹ per sq ft of built-up area), add outside works and government charges, and share rate cards with clients. Built for Deoria / Gorakhpur, eastern UP.

The app runs entirely in the browser. There is no server and no database. Rates, quotes, research notes and settings are saved in the browser's local storage on each device. You move data between devices with **Settings → Export / Import**.

## How it works: three steps

The team works in this order. The app's top bar follows the same order.

| Step | Page | What it does |
|---|---|---|
| 1 | **Find prices** | A full-screen spreadsheet with two tabs. **Items and brands**: everything we buy (cement, sariya, WC, wash basin, wires, door frames…), each brand or type on its own line. **Fixed costs**: labour contracts, daily wages, equipment hire, transport, fees, and supervision / overheads / margin; daily wages, hire and transport are "check only" and not added to quotes. Market discovery only: which brand is in which package is set on Make packages. Columns: **Online** (found on the internet, with source), **Market** (type shop prices straight into the yellow column; the middle of them is used), **We use** (market price once there is one, otherwise our estimate). Item names carry the local word in brackets, e.g. Coarse sand (morang). |
| 2 | **Make packages** | Starts with Basic. For one sample house (plinth, floors, ceiling height, foundation depth, rooms, structure, optional outside works), with a plan drawing beside it: what the house is, how the item total becomes the price per sq ft (supervisor, overheads, design, contingency, margin, GST), and a spreadsheet of every item in the package with brand, quantity, rate, amount and how the quantity is counted. Admins change brands in the sheet. Then the price list by floors (G to G+4) with a PDF for clients. |
| 3 | **Price a house** | Plinth area, floors, rooms, structure, package. Every change from the standard package is listed with what it adds per sq ft; outside works and fees show as an all-in rate. Plan drawing beside the price. Shows price per sq ft, total and months, then "Why this price": every item as quantity × price, then supervisor, running costs, safety buffer, profit and GST. More details and outside works are folded away. Save, copy for WhatsApp, PDF, CSV. |
| | **Saved** | Saved quotes: search, open, duplicate, delete. |
| | **Settings** | Your name and role, company details for PDFs, export/import, material amounts and margin (advanced), reset. |

Estimates come from the first price sheet. Items that were split later (WC, basin, accessories, taps, shower, wires, switches, conduit, CPVC, SWR) start at a rough share of the old combined price. Online prices were looked up on 18 Dec 2026 (152 of 168 rows); many cover material only, without labour, frames or fitting, so quotes never use them directly. The formula tests use the original price sheet, kept in `test/fixtures/spec-catalogue.json`.

## Run it on your computer

You need Node.js 20 or newer (`node -v` to check).

```bash
cd house-pricing-desk
npm install
npm run dev
```

Open http://localhost:3000. To try it on your phone, connect the phone to the same Wi-Fi and open `http://<your-computer's-IP>:3000`.

Other commands:

```bash
npm test          # pricing unit tests (Vitest)
npm run lint      # ESLint
npm run build     # production build
npm start         # serve the production build on port 3000
```

No environment variables are needed.

## First-time setup

1. Open **Settings**. Enter your name, company details and logo. These go on every PDF.
2. Your device starts as **Admin**. On colleagues' phones, set the role to **Member**: they can add shop prices and make quotes, but not change our prices or packages.

Roles are a convenience, not security: anyone with the device can switch role in Settings.

## Sharing with the team

Each device keeps its own data. Every month:

1. Team members add shop prices on their phones in **Find prices**, then **Settings → Export all data** and send the file on WhatsApp.
2. The admin opens **Settings → Import a file**. Shop prices are **added** to the admin's, never replaced.
3. The admin presses **Use ₹X** on the items that changed, checks **Make packages**, and downloads a fresh price list PDF.
4. The admin exports and sends the file back. Colleagues import it, keeping "Our prices, brands, packages" ticked, so everyone uses the same prices.

Use the export file as a backup too. Browsers can clear saved data, so export after any big change.

## Live site (GitHub Pages)

https://ankitnathtiwari6.github.io/house-pricing-desk/

The site is the static build on the `gh-pages` branch. To publish a new version:

```bash
npm run build:pages          # static site in out/, for the /house-pricing-desk/ path
touch out/.nojekyll
cd out && git init -b gh-pages && git add -A && git commit -m "Deploy" \
  && git push -f https://github.com/ankitnathtiwari6/house-pricing-desk.git gh-pages
```

Each person's data (prices, quotes) stays in their own browser. Use Settings → export / import to share it.

## Deploy to Vercel (later)

The app is all static pages, so any static host works. On Vercel:

1. Push this folder to a GitHub repository.
2. On vercel.com: **Add New → Project**, import the repository. The framework is detected as Next.js; keep the defaults. No environment variables.
3. Click **Deploy**. Share the URL with the team; each person then imports the latest export file once.

## How the price is built

`src/lib/pricing.ts` holds the pricing model as pure functions, `calc()` for roof-to-roof and `addons()` for outside works, approvals and registration. In short:

- **Built-up area** = plinth × floors + stair room.
- **Quantities** come from area and room counts, using the model settings (cement bags, steel kg, bricks… per sq ft; tiles and plumbing per toilet; doors per room).
- **Foundation** is priced on the plinth and grows with floors and depth.
- **Brands change the rate, not the quantity.** A package is a default brand for each item.
- **Structure** (columns, beams, slab, footings, plinth beam) starts at the standard for the number of floors, as commonly built around Deoria and Gorakhpur. The per-sq-ft amounts already include that standard frame; a bigger or smaller frame adds or takes off only the difference in concrete (RCC 1:1.5:3) and steel. See `src/lib/structure.ts`.
- **Plan drawing** is a schematic made from the plinth, front width, column grid and room counts (`src/lib/plan.ts`). It is for talking to the client, not for construction.
- **Total** = direct cost + supervision + site overheads + design → + contingency → + margin → + GST.
- **Outside works** get contingency, margin and GST. **Approvals** and **stamp duty + 1% registration** are passed on at cost.

`test/pricing.test.ts` locks the model to known answers, for example Standard G+1, 1,200 sq ft plinth = ₹2,259/sq ft with foundation, and the full slab table.

GST on house construction works contracts is commonly 18%; some sources say 12%. Confirm with your CA. Change it in **Settings → How much material, and our margin**.

## Project layout

```
src/
  app/                 pages: home, prices, packages, quote, quotes, settings
  components/          top bar and form controls
  data/seed.json       catalogue, brands, rates, model defaults, research checklist
  lib/pricing.ts       pricing model (pure, tested)
  lib/discover.ts      shop prices: middle price, where a price came from, how much a house needs
  lib/store.ts         browser storage, actions, cross-tab sync
  lib/exporters.ts     WhatsApp summary, CSV, quote PDF, rate card PDF
test/pricing.test.ts   unit tests
```

The seed is copied into the browser once, on first open. After that, the browser's copy is what you edit; **Settings → Reset everything** goes back to the seed.

## Notes

- PDFs use built-in fonts, which have no ₹ sign, so PDFs print amounts as "Rs".
- Custom items you add are priced either per sq ft of built-up area or as one lump sum per house (Outside items are always a lump sum).
- Two tabs on the same device update each other live. Different devices only sync through export/import.
