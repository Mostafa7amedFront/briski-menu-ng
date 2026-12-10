# بريسكي | BRISKI menu site

Menu and ordering site for **بريسكي (BRISKI)** - a grill and sandwich place in تلا، المنوفية, Egypt.

- **Live:** https://briski-eg.vercel.app/
- **Stack:** Angular 22 (standalone components + signals), TypeScript, no SSR
- **Brand:** maroon `#630716` and gold `#F2A71B`, Cairo typeface, RTL Arabic

## What is in it

- Home with the hero slider, the "الأكثر طلبًا" cards and the full section list
- Menu with filter chips (الكل / الساندوتشات / الحواوشي / الوجبات / الإضافات) and per-category pages
- Offers, contact (delivery numbers + embedded Google map), cart, checkout and order confirmation
- Cart state kept in `localStorage` under `briski-cart`
- Opening animation: the BRISKI logo and its three gold diamonds, then the site fades in
  (skipped when the visitor asks for reduced motion)

## Structure

```
src/
  app/
    core/        menu data, cart service (signals), number formatting
    pages/       home, menu, category, offers, contact, cart, checkout, done
    ui/          header, bottom nav, item row, qty control, cart bar, slider, intro
    app.routes.ts  hash routes: #/ #/menu #/c/:id #/offers #/contact #/cart #/checkout #/done
  styles.css     design tokens and all component styling
public/
  img/           logo, hero and product photos
  vercel.json    no-store headers for the HTML shell
```

Routing uses `withHashLocation()` so deep links work on static hosting without rewrites.

## Run it

```bash
npm install
npm start          # dev server on http://localhost:4200
npm run build      # production build -> dist/briski-ng/browser
```

## Deploy

The site is a static build served by Vercel. Point Vercel at this repo with:

- Framework preset: **Angular**
- Build command: `npm run build`
- Output directory: `dist/briski-ng/browser`

## Notes

- Orders are front-end only for now: the confirmation page states that the order is stored on the
  visitor's device and is not sent to the restaurant yet.
- Delivery fee is 20 EGP. The Vodafone Cash / InstaPay wallet numbers are still placeholders.
- Menu items, prices and copy live in `src/app/core/menu.ts`.
