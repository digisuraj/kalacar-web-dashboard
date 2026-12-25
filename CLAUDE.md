# Kalacar owner dashboard: guide for Claude

The private admin panel the owner uses to run kalacar.in: orders, order sheet, left checkouts,
products, customers, coupons, pages, reviews, inquiries, ad results and every shop setting.

It is a **React 19 + Vite + TypeScript** single-page app with **no database and no API of its own**.
All data comes from the shop repo (`digisuraj/kalacar-web-app`, Next.js) through `/api/*`, mostly
`/api/admin/*`. Sign-in is Google; only emails in the shop's `KALACAR_OWNER_EMAILS` get in.
So most features need a change in **both** repos: the API and saved-settings type in the shop, the
screen here.

## Where things are

| Path | What |
|---|---|
| `src/owner-dashboard.tsx` | The app shell: sidebar sections, URL paths (`sectionPaths`), Orders, Products, Overview |
| `src/admin-api.ts` | Every call to the shop API. Add new endpoints here |
| `src/site-content-types.ts` | Copy of the shop's editable-settings types (`src/data/site-content.ts` in the shop). Keep both in step |
| `src/settings-tabs.tsx` | Settings page tabs; each tab is its own file: `trust-settings.tsx`, `footer-settings.tsx`, `seo-settings.tsx`, `tracking-settings.tsx`, `instagram-settings.tsx`, `logo-settings.tsx`, `festive-settings.tsx`, `product-page-settings.tsx`, `home-editor.tsx`, `owner-emails.tsx`, `payment-status.tsx`, `push-alerts.tsx`, `store-visibility.tsx` |
| `src/setting-switch.tsx`, `src/editor-fields.tsx`, `src/dashboard-ui.tsx` | Shared switches, text/icon fields and UI pieces. Reuse them so everything looks the same |
| `src/order-sheet.tsx`, `src/new-order.tsx`, `src/checkouts-section.tsx` (with `src/checkout-steps.tsx`: how far people get), `src/print-label.tsx` | Order reports (the order sheet, pieces sold, ad cost per month, net profit), WhatsApp orders, left checkouts, labels |
| `src/ad-results.tsx` | Ad results at `/campaigns` (visitors, add to bag, orders per ad, cost per order, link maker) |
| `src/icons.tsx`, `src/style.css` | Icons and all styles |
| `server.cjs` | Production server: serves `dist/` and forwards `/api`, `/images`, `/uploads` to the shop (`KALACAR_SHOP_URL`) |
| `tests/browser/` | Playwright tests with a fake API in `mock-api.ts` (add mock data for new endpoints there) |
| `tests/unit/` | Vitest tests |

## Rules (from the owner)

1. Keep the dashboard's current look: reuse existing components, classes and icons.
2. Every shop element gets editable words, an icon picker where it makes sense, and an on/off
   switch, with a short plain-English hint. Show a preview when it helps.
3. Honest trust only on the shop: no fake scarcity, timers, counts, reviews, COD or free gift.
4. **No secrets** in code, commits or chat. This repo is **public**. Keys go into the shop's
   settings or Hostinger environment variables. No personal emails or phone numbers in code.
5. The owner uses this on a phone too: check new screens at phone width.

## Run and check

```bash
npm install
npm run dev            # http://127.0.0.1:5173; forwards /api to the shop at http://127.0.0.1:3000
npm run lint           # tsc --noEmit
npm test               # vitest
npx playwright test    # needs `npm run dev` running; uses the mock API, not real data
npm run build          # MUST pass before any push: a broken build breaks the live dashboard
```

To see real screens locally, run the shop (`npm run dev` in the shop repo) too and sign in with
an owner Google account. **The shop then uses the live database**, so be careful with buttons
that change orders, products or customers.

## How to ship a change

1. `git switch -c feat/<short-name> origin/main`; use the same branch name as the shop PR if
   there is one.
2. Change, test, `npm run build`, commit, push, open a PR into `main`.
3. **Merge the shop PR first**, then this one. Merging to `main` deploys.

## Talking with the owner

The owner is not a developer. Use short plain words (Hindi/Hinglish is fine), describe what
they'll see on screen, and send a screenshot.
