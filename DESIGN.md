# Design — LUMAX Reality web

Derived from the shipped build (src/app/globals.css). The approved comp is `.impeccable/mocks/comp-2.png` ("Česko | Egypt" split hero with one search across both markets).

## Thesis

One agency, two markets, one search. Real LUMAX photography leads every surface; the interface is black, quiet and exact, and gold appears only where something is worth acting on or reading as a number (prices, the primary button, markers).

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink` | #0B0B0B | page ground (brand black) |
| `--ink-2` / `--ink-3` / `--ink-4` | #121211 / #1A1916 / #26241F | raised surfaces: cards, forms, admin panels |
| `--gold` | #DBC294 | brand gold: primary button, prices, icons, active state |
| `--gold-hi` / `--gold-deep` | #E9D6B0 / #B89A63 | button hover / hairlines, pill border |
| `--text` / `--text-2` / `--text-3` | #F5F3EF / #C9C4BA / #9D978C | body, secondary, meta (all ≥4.5:1 on ink) |
| `--line` / `--line-soft` | gold 20 % / white 10 % | dividers |

Dark is chosen from the use scene (evening browsing on a phone, photography at dusk), and is the brand's own black.

## Type

Open Sans (brand profile), self-hosted via next/font, weights 400–800. Headline 800, −0.03em, `clamp(44px, 5.15vw, 79px)` (comp cap height 54 px). Section titles 700, 26–34 px. Body 16–18 px, measure ≤68ch. Prices and all numbers use tabular figures (`.tnum`).

## Layout

Content width 1328 px plus `clamp(20px, 5vw, 104px)` gutters. Spacing scale 4/8/12/16/24/32/48/72/112. Radius 8 px for cards and inputs, pill for search and chips. Listing card = photo 313:222 with price in gold over a dark foot, title, place, area.

## Components

Top bar (logo wordmark, dotted nav, phone) · split hero with two market links and labels · pill search (offer, type, place grouped by country, price grouped by currency) · section head with gold hairline and arrow link · listing card with country chip · gallery with lightbox · fact row and parameter list · lead form (honeypot, consent, inline error) · footer. Administration reuses the palette in an Operate density: table with portal status dots (green live/feed, gold dry run, red error), editor in fieldset cards, sticky save bar.

## Motion

One authored entrance: hero photos settle from a slight blur and scale, headline and search rise after them. Everything else is hover feedback (image scale 1.03–1.04, card lift 3 px). `prefers-reduced-motion` removes all of it.

## Rules

- Never redraw the logo; use `public/brand/logo-wordmark.png`.
- Only real photography of real listings; no generated houses.
- No invented claims (reviews, statistics, response times, awards).
- No eyebrow labels, gradient text, or decorative glass.
