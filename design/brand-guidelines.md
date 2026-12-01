# Raku — Brand Guidelines v2.0

> Last updated: 2026-11-27
> Status: Draft. The name had only a basic check (PDKI text search found no active RAKU mark in class 25 on the first page, `raku.com` is taken). This is not a legal clearance. Claims about design and production are drafts until confirmed.

## Quick Reference

| Element | Value |
|---------|-------|
| Name | Raku (the logo is RAKU in capitals with wide spacing; in body text write "Raku") |
| Logo | RAKU wordmark, Outfit Medium, letter-spacing 0.32 em, outlined. Lockup with ラク. Monogram R in a circle (`assets/logo/`) |
| Meaning | "Easy, comfortable" in Japanese (楽) |
| What we are | Own shoe label with product lines. Designed in-house, made in Indonesia (draft). |
| Promise | Dirancang sendiri. Dibuat di Indonesia. (draft) |
| Tagline | Pilih pas. Jalan santai. |
| Feeling | Calm confidence: put-together without trying |
| Primary Color | #111111 |
| Secondary Color | #6B6B68 |
| Accent Color | None. Ink is the only UI color |
| Heading Font | DM Sans 500 |
| Body Font | DM Sans 400 |
| Voice | Chill, minimal, honest |

---

## 0. Brand Foundation

### Positioning

Raku designs its own shoes. The brand is the shoe and the feeling of *raku*: easy, comfortable, no fuss.
The UI stays quiet (monochrome) so the shoes carry all the color.

### Audience

All ages, core 16–35. Indonesia first. Budget to mid price with a premium touch.

### Premium touch (comes from design and service, not price)

- Own design: clean silhouettes, colors that go with anything
- Made in Indonesia (draft, to confirm)
- Consistent, clean product photography
- Easy size exchange (draft)
- Good packaging and a thank-you card

### Lines (catalog structure)

Customers shop by tempo, not by shoe type. Shoe type and size are filters inside each line.

| Line | Feeling | Moment |
|------|---------|--------|
| Calm | Light and quiet | Tiap hari, kampus, nongkrong, jalan sore |
| Flow | Versatile, goes with everything | Dari pagi sampai malam |
| Pulse | Bolder, made to be seen | Akhir pekan, event, foto |

Lines are told apart by layout and photography, never by color. Line names are English, the brand name is Japanese.
Model names are placeholders for now ("Raku Calm 01"). Real model names are not decided: one word each, taken from one themed world per line.

### Out of scope for v1

No discounts, sale prices, strikethrough prices, "New"/"Baru" badges or countdowns. Every product shows one price.

---

## 1. Color Palette

Monochrome base and one error color. No accent color. Nothing else. The product photos carry all the color.

### Primary Colors

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| Ink | #111111 | rgb(17,17,17) | Text, primary buttons, logo, icons |
| Ink Dark | #000000 | rgb(0,0,0) | Primary button hover |

### Secondary Colors

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| Stone | #6B6B68 | rgb(107,107,104) | Secondary text, line labels, placeholders |

### Accent

Raku has no accent color. Ink does every job an accent would do:

- Selected, active and done states use Ink fill, Ink underline, weight (500) and icons.
- Color is never the only signal. Pair it with a fill, an underline, an icon or text.
- Error red is the only other UI color, and only for errors.

### Neutral Palette

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| White | #FFFFFF | rgb(255,255,255) | Page background |
| Mist | #F5F5F4 | rgb(245,245,244) | Product photo background, tiles, inputs |
| Line | #E5E5E3 | rgb(229,229,227) | Borders, dividers |
| Disabled | #B5B5B2 | rgb(181,181,178) | Out-of-stock sizes, disabled text (never body text) |

### Semantic Colors

| State | Hex | Usage |
|-------|-----|-------|
| Success | #111111 | Added to cart, payment success. Ink text with a check icon on Mist. |
| Error | #D92D20 | Form errors, failed payment, size out of stock. Errors only. |
| Warning | #111111 | Use ink text with an icon. No yellow. |
| Info | #111111 | Use ink text with an icon. No blue. |

### Accessibility (on White)

| Pair | Contrast | Level |
|------|----------|-------|
| Ink on White | 18.9:1 | AAA |
| Stone on White | 5.3:1 | AA |
| Error on White | 4.8:1 | AA |
| White on Ink | 18.9:1 | AAA |

Never use Disabled (#B5B5B2) for readable text, including the dim half of a big statement (use Stone there). Never use color alone to show state: always pair it with an icon or text.

---

## 2. Typography

### Font Stack

```css
--font-heading: 'DM Sans', system-ui, -apple-system, sans-serif;
--font-body: 'DM Sans', system-ui, -apple-system, sans-serif;
```

One family, DM Sans. Titles are weight 500 with tight tracking. Everything else is 400, with 500 for emphasis.

### Type Scale

| Element | Font | Size (Desktop) | Size (Mobile) | Weight | Line Height |
|---------|------|----------------|---------------|--------|-------------|
| Display | DM Sans | 64px | 40px | 500 | 1.05 |
| H1 | DM Sans | 48px | 32px | 500 | 1.1 |
| H2 | DM Sans | 36px | 28px | 500 | 1.15 |
| H3 | DM Sans | 20px | 18px | 500 | 1.3 |
| Body | DM Sans | 16px | 16px | 400 | 1.5 |
| Small | DM Sans | 14px | 14px | 400 | 1.5 |
| Caption | DM Sans | 12px | 12px | 400 | 1.4 |
| Price | DM Sans | 16px | 16px | 500 | 1.3 |

### Roles

Titles, big statements and UI all use DM Sans, told apart by size, weight and tracking. Full rules and the decision test are in `docs/design-system.md` under "Typography roles".

### Font Loading

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500&display=swap" rel="stylesheet">
```

DM Sans is free for commercial use.

---

## 3. Logo Usage

### Concept

RAKU in **Outfit Medium capitals**, letter-spacing 0.32 em. The wide, even spacing reads as unhurried: easy going. A small **ラク** (Noto Sans JP Medium) sits under it in the lockup and shows where the name comes from.
Letters are converted to outlines, so the files render the same everywhere without the fonts installed.
The earlier Kala logo is kept in `assets/logo/legacy-kala/` for reference only.

### Variants

All files live in `assets/logo/`.

| Variant | File | Use Case |
|---------|------|----------|
| Wordmark | logo-wordmark.svg | Ink. Header, packaging, documents. |
| Wordmark reverse | logo-wordmark-white.svg | White. On Ink or dark photos. |
| Lockup | raku-lockup.svg | Ink. RAKU with ラク below. Large uses only: packaging, hero, cards. |
| Lockup reverse | raku-lockup-white.svg | White. Same, on Ink or dark photos. |
| Monogram | logo-mark.svg | R in an Ink circle. Favicon, app icon, Instagram avatar, heel tab. |
| Monogram reverse | logo-mark-white.svg | Ink R in a White circle. On dark backgrounds. |

Approved logo colors: Ink on White, White on Ink.
No italic anywhere. Headlines use DM Sans 500.

### Clear Space

Minimum clear space = height of the letter "R" on every side.

### Minimum Size

| Context | Minimum Width |
|---------|---------------|
| Digital - Wordmark | 64px |
| Digital - Lockup (with ラク) | 160px. Below that the katakana is unreadable, use the wordmark. |
| Digital - Monogram | 24px |
| Print - Wordmark | 20mm |

### Don'ts

- Don't set it in lowercase or change the letter-spacing (in body text write "Raku")
- Don't rotate, stretch or outline it
- Don't add shadows or effects
- Don't place it on busy photos without a solid backing

---

## 4. Voice & Tone

### Brand Personality

| Trait | Description |
|-------|-------------|
| **Chill** | Relaxed and unhurried, like a friend who knows shoes |
| **Minimal** | Short sentences. Say it once. |
| **Honest** | Facts over hype. Say what we make and how. |
| **Warm** | Casual Indonesian, friendly, never pushy |

### Voice Chart

| Trait | We Are | We Are Not |
|-------|--------|------------|
| Chill | Santai, calm | Lazy, careless |
| Minimal | Short, clear | Cold, robotic |
| Honest | Factual, transparent | Hype, overpromising |
| Warm | Friendly, casual | Alay, slang-heavy |

### Writing Rules

- Casual Indonesian (pakai "kamu", not "Anda")
- No exclamation marks
- No ALL CAPS in copy (exceptions: the RAKU logo and small labels with wide tracking)
- Buttons: verb first, 1–3 words ("Lihat koleksi", "Tambah ke keranjang", "Cek pesanan")
- Errors: say what happened, then what to do

### Tone by Context

| Context | Tone | Example |
|---------|------|---------|
| Hero | Calm, confident | "Pilih pas. Jalan santai." |
| Product | Factual | "Canvas 12 oz. Sol karet vulkanisir." |
| Error | Calm, helpful | "Ukuran 42 lagi habis. Pilih ukuran lain." |
| Success | Brief | "Ditambahkan ke keranjang." |
| Order | Reassuring | "Pesanan kamu sudah dikirim. Cek resi di sini." |

### Prohibited Terms

| Avoid | Reason |
|-------|--------|
| Murah banget, termurah | We are not a discount store |
| Promo, diskon, sale | Not part of v1 |
| Best seller, hits, viral | Hype words |
| KW, replika, mirror | Never, even to compare |
| Buruan, terbatas | Pushy, creates false urgency |

---

## 5. Imagery Guidelines

### Product Photography

- **Background:** solid Mist (#F5F5F4), no props
- **Angles:** side (hero), top, sole, back, one detail close-up. Same order for every product.
- **Lighting:** soft, even, no hard shadows
- **Crop:** shoe facing left, centered, same scale across the catalog
- **Ratio:** 4:5 for cards and detail pages

This rule keeps every model, in every line, looking like one label.

### Lifestyle Photography

- Real people, natural light, everyday Indonesian settings (street, campus, cafe)
- Calm, unposed moments
- Muted, natural color grading

### Icons

- Style: outline only, 24px grid
- Stroke: 1.5px
- Color: Ink. Error icons use Error red.

---

## 6. Design Components

### Buttons

| Type | Background | Text | Border | Radius |
|------|------------|------|--------|--------|
| Primary (the one main action) | #111111 | #FFFFFF | none | 9999px |
| Secondary | none | #111111, underlined | none | 0 |
| Secondary, full width (e.g. "Lanjut dengan Google") | Transparent | #111111 | 1px #111111 | 8px |
| Tertiary | none | #111111 | none, underline on hover | 0 |

### Size Picker

| State | Style |
|-------|-------|
| Default | White, 1px Line border, Ink text |
| Selected | Ink background, White text |
| Out of stock | Disabled text, strikethrough, still visible |

### Product Card

Photo (Mist, 4:5) → Line, or type on a single-line page (Caption, Stone) → Name (Small, Ink) → Price (Price, Ink). No badges.

### Spacing Scale

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Tight spacing |
| sm | 8px | Compact elements |
| md | 16px | Standard spacing |
| lg | 24px | Card groups |
| xl | 32px | Section padding |
| 2xl | 48px | Mobile section gap |
| 3xl | 96px | Desktop section gap |

### Border Radius

Underline first. Rounding is the exception: pills mark the one main action, form fields stay softly rounded, everything else is sharp.

| Element | Radius |
|---------|--------|
| Primary buttons | 9999px |
| Form fields (inputs, selects, quantity stepper) | 8px |
| Product photos, tiles, cards, containers, modals, drawers | 0 |
| Size chips, filter chips, tabs | 0 (underline when selected) |

---

## AI Image Generation

### Base Prompt Template

```
Minimal editorial product photography, single sneaker on a solid warm light grey background (#F5F5F4), soft even studio light, gentle natural shadow, shoe facing left, centered, lots of empty space, muted natural colors, calm and premium mood, no text, no props.
```

### Style Keywords

| Category | Keywords |
|----------|----------|
| **Lighting** | soft, even, natural daylight |
| **Mood** | calm, confident, relaxed |
| **Composition** | centered, minimal, lots of negative space |
| **Treatment** | muted, natural, low contrast |
| **Aesthetic** | editorial, monochrome, timeless |

### Visual Don'ts

| Avoid | Reason |
|-------|--------|
| Neon, gradients, glow | Breaks calm, minimal feel |
| Busy props or backgrounds | Shoes must be the only hero |
| Other brands' logos on shoes | Only the Raku logo appears on our shoes |
| Heavy filters | Product color must stay true for buyers |

---

## Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-11-26 | Initial guidelines: name, foundation, moods, mono palette with Forest accent, type, voice |
| 1.1 | 2026-11-26 | Logo: italic wordmark and monogram SVGs added |
| 1.2 | 2026-11-27 | Typography roles: serif for titles, sans for statements and UI |
| 1.3 | 2026-11-27 | One typeface: DM Sans replaces Instrument Serif and General Sans |
| 1.4 | 2026-11-27 | No accent color: Forest removed, states shown with Ink fill, underline and icons. Docs updated ahead of the code |
| 2.0 | 2026-11-27 | Rebrand: Kala (multi-brand reseller) becomes Raku (own shoe label). New name, logo, lines Calm/Flow/Pulse, new claims (drafts) |
