# Raku design handoff

Static HTML design for the Raku shoe store (10 pages), built on shared tokens. Use it as the reference for the real build.

## Folders
- `designs/`  10 pages: home, catalog, product, checkout, payment, auth, account, order, story, help
- `assets/`   design-tokens.css (+ .json), components.css, layout.css, nav.js, logo/ (SVG), images/ (placeholder photos)
- `docs/`     brand-guidelines.md, design-system.md, design-system.html (visual reference), mvp-scope.md

## Run it
From this folder:

    python -m http.server 5500

Open http://localhost:5500/designs/home.html (open pages through a server, not by double-click, so relative paths and fonts load).

## Stack plan (docs/mvp-scope.md)
Next.js + Postgres + admin. Midtrans Snap for payment, Biteship for shipping, guest checkout.

## Important: placeholders and drafts
- Product names, prices, stock, specs and the size table are demo data.
- Photos in assets/images are placeholders. Their licence is NOT verified, two show other brands' shoes, one is a factory that is not ours. Replace before launch.
- Claims are drafts: "designed by us, made in Indonesia", 7-day size exchange, same-day shipping before 15:00. Search for `DRAFT` and `PLACEHOLDER` comments in the HTML.
- WhatsApp / Instagram / Email links are `#`. Order IDs use the RK- prefix (demo).
- The name Raku had only a basic trademark check. Not a legal clearance.
- assets/logo/legacy-kala/ holds the old Kala logos, for reference only.

## Mapping to a Next.js app
home -> app/page.tsx; catalog?line= -> katalog/[line]; product -> produk/[slug]; checkout, payment, auth, account, order, story, help -> their own routes.
Shared pieces to make components: Header + mega menu (nav.js), Footer, ProductCard, SizePicker, CartDrawer, Toast, Field.
Catalog filter, cart and checkout logic in the pages is inline demo JS: replace with API calls.
