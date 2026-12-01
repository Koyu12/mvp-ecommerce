# Raku — MVP Scope v1.1

> Last updated: 2026-11-26
> Brand: `docs/brand-guidelines.md` · Components: `docs/design-system.md`

## Decisions

| # | Decision | Choice | Why |
|---|----------|--------|-----|
| 1 | Design or build | **Design first** as HTML pages on the real tokens, then build **custom** | Pages double as the build reference; custom fits Midtrans and Biteship |
| 1b | Build stack (later) | Next.js + Postgres + simple admin | Full control, no monthly platform fee |
| 2 | Guest checkout | **Yes** | Forced sign-up loses buyers. Account is optional after purchase. |
| 3 | Payment | **Midtrans Snap** | VA, QRIS, GoPay, OVO, DANA, ShopeePay, cards in one popup. Needs NIB. |
| 4 | Shipping | **Biteship** | JNE, J&T, SiCepat, AnterAja, GoSend in one API, live rates and tracking. |

Not in MVP: COD, discounts, vouchers, wishlist, reviews, points, blog, live chat, multi-language.

## Pages

Mobile first (375px), then tablet and desktop. Design order: 1 → 4 → 6 → rest.

### Shop
| # | Page | Must have |
|---|------|-----------|
| 1 | Home | Hero + tagline, 3 line tiles, one rail of picks filtered by line, own-design statement, footer |
| 2 | Catalog (per line) | Product grid. Filters: shoe type, size, price range. Sort: newest, price. |
| 3 | Search | Header search, results reuse catalog grid, empty state |
| 4 | Product detail | 4:5 gallery, line, name, price, size picker with stock, size guide, add to cart, delivery estimate, own-design note, specs, similar products |
| 5 | Cart | Drawer after add + full page. Change qty, remove, subtotal. |

### Checkout
| # | Page | Must have |
|---|------|-----------|
| 6 | Checkout | One page, 3 steps: contact → address and courier (Biteship rates) → pay (Midtrans Snap) |
| 7 | Payment status | Pending (VA / QRIS + deadline), success, failed with retry |

### Account
| # | Page | Must have |
|---|------|-----------|
| 8 | Login / Register | Email + password, Google. Forgot password. |
| 9 | My account | Profile, saved addresses, order list |
| 10 | Order detail | Items, payment, tracking number, status timeline |
| 11 | Track order | Guests: order number + email or phone |

### Info
| # | Page | Must have |
|---|------|-----------|
| 12 | Help | Size guide, who makes it, shipping, returns and size exchange, FAQ, WhatsApp (`designs/help.html`, draft content) |
| 13 | Legal | Privacy, terms |
| 14 | 404 | Short message, link to catalog |
| 15 | Our Story | Name meaning, why we design our own, 3 values, three lines, manifesto, CTA (`designs/story.html`) |

### Admin (build phase)
Products with photos and stock per size, orders, enter tracking numbers, mark packed/shipped.

## Open questions (owner must decide before launch)

- Return and size-exchange window (draft uses 7 days)
- Free shipping threshold, if any
- WhatsApp number, Instagram handle, domain
- Payment deadline for VA / QRIS (Midtrans default 24h)

> v1.1 (2026-11-27): rebrand to Raku. Catalog is by line (Calm, Flow, Pulse) with no Brand filter. Product data, photos and claims about design and production are placeholders or drafts.
