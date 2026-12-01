# Raku — Design System v1.1

> Brand rules: `docs/brand-guidelines.md`
> Tokens for code: `assets/design-tokens.css` (primitive → semantic → component). `assets/design-tokens.json` holds the primitive and semantic layers only.
> Visual reference: `docs/design-system.html`

## Principles

1. **Shoes are the only color.** UI is Ink and White. There is no accent. Red marks errors.
2. **Mobile first.** Design at 375px, then scale up. Every tap target is at least 44px.
3. **One primary button per view.** Everything else is secondary or text.
4. **State is never color alone.** With no accent, show state with fill, underline, weight, an icon or text.
5. **No hype UI.** No badges, countdowns, discounts or pop-ups.
6. **Underline first.** One pill per view (the main action). Form fields keep 8px rounding. Photos, cards, containers, chips and tabs are sharp, and selection is shown with an underline.

## Token layers

```
Primitive   --color-ink: #111111
   ↓
Semantic    --text-primary: var(--color-ink)
   ↓
Component   --button-primary-bg: var(--btn-primary-bg)
```

Components only read component tokens. Never use raw hex in components.

## Color

Ink, White and neutrals only. No accent color. Shoe photos carry the color.

| Role | Token | Hex | Use for |
|------|-------|-----|---------|
| Ink | `--color-ink` | #111111 | Text, primary button, selected and active states, icons |
| White | `--color-white` | #FFFFFF | Page background, text on Ink |
| Mist | `--color-mist` | #F5F5F4 | Surfaces, product photo background, success and info banners |
| Line | `--color-line` | #E5E5E3 | Borders, dividers |
| Stone | `--color-stone` | #6B6B68 | Secondary text, labels, placeholders, the dim half of a statement |
| Disabled | `--color-disabled` | #B5B5B2 | Out-of-stock sizes and disabled controls only. Never readable text. |
| Error | `--color-error` | #D92D20 | Errors only |

### How state is shown without an accent

| State | How |
|-------|-----|
| Selected (size, tab) | Ink fill with White text for chips. Ink text, weight 500 and 2px Ink underline for tabs. |
| Active filter | Ink text, 2px Ink underline and a × icon (hover: strikethrough on "Hapus"). |
| Done (checkout step, order timeline) | Ink check or filled dot. Current is an Ink ring. Pending is Line. |
| Success | Ink text, check icon, Mist background. |
| Error | Error red, alert icon and text. |

### Status of the code

Docs were updated first. Until the implementation step, `assets/design-tokens.css` and the pages still use Forest (`--accent`, `--success`, and their uses). Plan: point `--accent` to Ink and replace the Forest-only states above.

## Typography roles

One family: **DM Sans** (Google Fonts, free for commercial use). Weights 400 and 500 only. Roles differ by size, weight and tracking, never by a second font.

| Role | Style | Use for | Never use for |
|------|-------|---------|---------------|
| Title | 500, tracking -0.025em, line-height 1.05-1.15, 28-64px | Hero tagline, section titles, page titles | Body text, buttons, labels |
| Statement | 500, tracking -0.01em, line-height 1.2, 28-64px | Big sentences read as a message (Home stepline, the "Kami cuma jual yang asli." block) | Section titles |
| Body and UI | 400 (500 for emphasis), tracking 0 | Paragraphs, menu, buttons, forms, product name, price, captions | Display sizes above 40px |
| Label | 12px, 400, uppercase, tracking 0.24em | Small eyebrow labels above titles (echo the RAKU logo) | Anything longer than a few words |

### Decision rule

Ask: is it a **name**, a **sentence**, or **UI**?

- A name for something (a section, a line, a page): Title.
- A sentence someone reads to the end, set large: Statement.
- Anything you read in small size or click: Body and UI.
- Still unsure: Body and UI.

### Constraints

- One family. Variation comes from size, weight and tracking.
- Weights 400 and 500 only. Do not use 600 or 700, and do not fake bold.
- No italic in text. (The logo is a separate asset.)
- Uppercase is only for Label and the logo. Never for headlines, buttons or sentences.
- Tokens: `--font-heading` and `--font-body` both point to DM Sans. `--heading-weight` (500) and `--heading-tracking` (-0.025em) carry the Title style.

### Why this choice

DM Sans is a geometric sans with clear small sizes, so one family covers titles and UI and keeps loading light. It sits close to the Outfit letterforms of the RAKU logo. The brand feels easy going because of spacing and tone, not because of a second typeface.

### Open decisions

- Stepline motion: currently pinned and scroll-driven. Time-based alternatives were previewed (blur-in, per phrase, grey-to-ink) and are not decided. The preview file was archived.
- DM Sans has no katakana. The logo ラク is an outlined asset, so this only matters if katakana ever appears as live text.

## Layout

| Breakpoint | Width | Columns | Side margin | Product grid |
|------------|-------|---------|-------------|--------------|
| Mobile | < 768px | 4 | 16px | 2 per row |
| Tablet | 768–1023px | 8 | 24px | 3 per row |
| Desktop | ≥ 1024px | 12 | 32px | 4 per row |

Max content width: 1280px. Section gap: 48px mobile, 96px desktop.

## Focus

All interactive elements show `--focus-ring` (2px white + 2px ink) on `:focus-visible`. Never remove outlines without this replacement.

---

## Components

### Button

| Property | Default | Hover | Active | Disabled | Loading |
|----------|---------|-------|--------|----------|---------|
| **Primary** bg | Ink | Black | Black, scale 0.98 | Line | Ink |
| **Primary** text | White | White | White | Stone | Spinner, label hidden |
| **Secondary** | Underlined text, 1px | 2px underline | 2px underline | Stone | — |
| **Secondary, full width** | 1px Ink outline, 8px radius | Mist fill | Mist fill | 1px Line | — |
| **Text** | Ink, no underline | Underline | Underline | Stone | — |

Primary: height 48px, pill. It is the only rounded button, and there is one per view. Secondary and text buttons are underlined text, 44px tap height. 14px medium. Primary is full width on mobile in forms and the product page.
Disabled is rare: prefer keeping it enabled and showing an error on tap (example: "Pilih ukuran dulu.").

### Input

| Property | Default | Hover | Focus | Error | Disabled |
|----------|---------|-------|-------|-------|----------|
| Border | 1px Line | 1px Stone | 1px Ink + focus ring | 1px Error | 1px Line |
| Background | White | White | White | White | Mist |
| Helper text | Stone | Stone | Stone | Error + icon | Stone |

Height 48px. Label above (14px Ink), never placeholder-only. Placeholder is a real example ("0812 3456 7890").
Use `type`/`inputmode` correctly: `tel` for phone, `email`, `numeric` for postal code.

### Size chip (product page)

| State | Background | Border | Text |
|-------|------------|--------|------|
| Default | White | 1px Line | Ink |
| Hover | White | 1px Ink | Ink |
| Selected | Ink | none | White |
| Out of stock | White | 1px Line | Disabled + strikethrough, not tappable |
| Error (none picked) | White | 1px Error | Ink, message below |

Min 56×44px. Grid of 5 per row on mobile. Size system label above: "Ukuran (EU)". Size guide link on the right.

### Filter chip (catalog)

Used as tabs (line picker, order status) and as text toggles. No box, no pill.

| State | Text | Underline |
|-------|------|-----------|
| Default | Stone | none |
| Hover (mouse only) | Ink | none |
| Selected (`aria-pressed="true"`) | Ink, medium | 2px Ink |
| Active filter (`.is-active`, with × to clear) | Ink, with the × icon | 2px Ink |

Height 44px. Horizontal scroll on mobile. On mobile, full filters open in a bottom drawer.

### Product card

```
┌──────────────┐
│              │  Photo: Mist bg, 4:5, sharp corners
│    shoe      │  Hover (desktop): second photo crossfade 250ms
│              │
└──────────────┘
Calm                 12px Stone (line; type on a single-line page)
Raku Calm 01         14px Ink
Rp 899.000           16px medium Ink
```

| State | Behavior |
|-------|----------|
| Default | As above |
| Hover | Second photo; name underline |
| Sold out (all sizes) | Photo at 50% opacity, "Habis" in Stone under price |
| Loading | Mist block for photo, 3 Mist bars for text |

The whole card is one link. No badges, no wishlist, no quick-add in v1.

### Line tile (home)

Home uses a photo bento: one feature tile on the left (with the only pill button) and three sharp photo tiles on the right, one per line (Calm, Flow, Pulse). Line name is white underlined text over a bottom scrim, with one short caption under it. Tiles press down to 0.98.

### Header

| Area | Mobile | Desktop |
|------|--------|---------|
| Left | Menu icon | Wordmark |
| Center | Wordmark | Calm · Flow · Pulse |
| Right | Search, Cart | Search, Account, Cart |

Height 64px, White, 1px Line bottom border. Sticky. Cart icon shows item count as a small Ink number, not a colored dot.

### Cart drawer

Opens from the right (desktop, 420px) or bottom (mobile, 90% height) after "Tambah ke keranjang".
Scrim `--scrim`. Contents: item rows (photo 64px, name, size, qty stepper, price, remove), subtotal, primary "Checkout", text link "Lanjut belanja".
Closes on scrim tap, Esc and close button. Focus is trapped inside while open.

### Quantity stepper

`[ − ]  1  [ + ]`, 36px buttons, 1px Line border. Minus at 1 becomes a trash icon. Plus stops at stock, then shows "Stok tinggal 2".

### Toast

Ink background, White text, sharp corners, bottom center. Auto-hide 3s. One at a time. Use for confirmations only ("Ditambahkan ke keranjang."). Errors go inline, not in toasts.

### Inline alert

| Type | Text | Icon | Background |
|------|------|------|------------|
| Error | Error | alert-circle | none |
| Success | Ink | check | Mist (for banners only) |
| Info | Ink | info-circle | Mist |

### Checkout steps

`1 Kontak — 2 Alamat & Kurir — 3 Bayar`
Current step: Ink, medium. Done: Ink check. Upcoming: Stone. On mobile show "Langkah 2 dari 3" plus the step name.

### Order timeline

Vertical list: Dibayar → Dikemas → Dikirim → Sampai.
Done: Ink filled dot + Ink line. Current: Ink ring, 2px. Pending: Line dot + Line line. Each done step shows date and time in Stone. "Dikirim" shows the courier and tracking number with a copy button.

---

## Motion

Rules (from emil-design-eng):

| Use | Duration | Easing |
|-----|----------|--------|
| Color and hover changes | 150ms | `ease` |
| Press feedback (buttons, chips, cards, tiles: `scale(0.97–0.98)`) | 160ms (`--duration-press`) | `--ease-out-strong` |
| Menus and popovers: enter | 180ms | `--ease-out-strong` |
| Menus and popovers: exit | 120ms | `ease-out` (exit is always faster) |
| Drawers (mobile menu, cart): open / close | 320ms / 200ms | `--ease-drawer` |
| Hero and marketing crossfades | 600ms | `--ease-out-strong` |

- Easing tokens: `--ease-out-strong` (UI in), `--ease-in-out-strong` (movement on screen), `--ease-drawer`. Never `ease-in` on UI. The old `--ease-out` stays for pages not yet updated.
- Hover styles only inside `@media (hover: hover) and (pointer: fine)`. Touch fires fake hovers.
- Animate `transform` and `opacity` only. Nothing enters from `scale(0)`.
- Prefer transitions over keyframes for anything the user can trigger repeatedly (they can be interrupted).
- Lists that filter or load enter with a short non-uniform stagger (0, 40, 70, 90ms).
- Swipe and drag: a quick flick counts by velocity, a slow drag by distance.

Reduced motion keeps fades and color changes and removes movement and loops (handled once in `components.css`).

## Copy patterns

| Situation | Copy |
|-----------|------|
| Add to cart | Tambah ke keranjang |
| No size picked | Pilih ukuran dulu. |
| Size sold out | Ukuran 42 lagi habis. Pilih ukuran lain. |
| Empty cart | Keranjang masih kosong. / Lihat koleksi |
| Empty search | Belum ketemu "{query}". Coba kata lain. |
| Payment pending | Selesaikan pembayaran sebelum {jam}. |
| Payment failed | Pembayaran gagal. Coba lagi atau pilih metode lain. |
| Order shipped | Pesanan kamu sudah dikirim. |

> v1.1 (2026-11-27): rebrand to Raku. Lines Calm, Flow, Pulse replace the four moods. The Brand column and filter are gone (one brand).
