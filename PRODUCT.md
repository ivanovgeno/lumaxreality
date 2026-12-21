# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js (App Router, TypeScript) with a built-in SQLite database (`node:sqlite`) and the listing administration in the same app. Chosen because one deployable app serves the public site (SEO, fast server-rendered listing pages) and the admin, and the portal export runs next to the data. Hosting undecided (VPS such as Wedos/Hetzner, or Vercel with a hosted database).

## Users

- **Buyers in Czechia** looking for a house, flat, plot or commercial property mainly in the Královéhradecký kraj (Jaroměř, Dvůr Králové nad Labem, Hradec Králové, Náchod, Trutnov and surroundings), often arriving from Sreality/iDNES or Instagram on a phone.
- **Czech buyers and investors interested in Egypt** (Hurghada, Sahl Hasheesh, El Gouna): holiday apartments and sea-view villas, priced in EUR, bought remotely; they need trust, process clarity and the full picture before flying out.
- **Owners who want to sell or rent** their property and are choosing an agency.
- **LUMAX brokers** who create and maintain listings in the administration and need them published on the web and on the portals without retyping.

## Product Purpose

The public website of LUMAX REALITY s.r.o. presents the agency and its listings (Czechia + Egypt), wins sellers (Chci prodat, odhad ceny) and turns visitors into enquiries. The administration is the single place where a listing is entered; publishing it there propagates it to the website and automatically to the real-estate portals (Sreality.cz, Reality.iDNES.cz, other portals via XML feed, foreign portals for Egypt). Success: more seller leads, more enquiries per listing, zero double entry.

## Positioning

A small regional agency with a full in-house marketing team (professional photo, video, drone, home staging, floor plans, social media; the agency produces its own Instagram reels) and a second market in Egypt that local competitors do not have. "Reality bez stresu." — complete service from first meeting to handover, with vetted lawyers and financial advisors.

## Operating Context

- Listings are currently managed in Poski REAL (to be replaced by the own administration). Listing numbers (`Číslo zakázky`) such as 0094 continue.
- Sreality export needs import credentials issued by Seznam to the agency (client ID + password); iDNES needs its own import account. Until issued, exports run in dry-run mode.
- The agency blog "Realitní zpravodaj" is published on black-reality.cz (external).
- Prices: CZK for Czechia, EUR for Egypt; rents per month. Some prices are "cena u makléře".

## Capabilities and Constraints

- Listing types: Prodej / Pronájem; categories Byty, Rodinné domy, Pozemky, Komerční, Rekreační, Ostatní; country CZ / EG.
- Listing fields follow the portal parameter sets (usable area, plot area, disposition, floor, condition, construction, ownership, energy class PENB, equipment, utilities) so the export can map them.
- Sold/rented listings move to "Realizováno" (references).
- Forms: Chci prodat (lead), contact, enquiry per listing, price estimate.
- Czech language first; English for the Egypt section is an open decision.

## Brand Commitments

- Name: LUMAX REALITY s.r.o., tagline "Reality bez stresu."
- Colours black #0B0B0B and gold #DBC294 (black-and-gold style must stay). Font Open Sans in the brand profile.
- Logo: official gold LUMAX REALITY wordmark (`public/brand/logo-wordmark.png`) and full logo with tower (`public/brand/logo.png`). Never redraw the logo.
- Direction (Geno, 2026-12-20): the category standard of luxury real-estate sites, executed at full craft, no novelty concept. Quality bar: Sotheby's International Realty, Engel & Völkers, Luxent, Knight Frank.
- Contact: Maxmilian Dlabola, jednatel; Na Zavadilce 795, 551 01 Jaroměř; +420 733 509 348; dlabola@lumaxreality.cz; IČO 24983748.

## Evidence on Hand

- 30 live listings (13 CZ, 17 Egypt) with real photos, descriptions and parameters, captured from lumaxreality.cz on 2026-12-20 (`data/seed.json`).
- Realised deals list on the current site (Realizováno), real but not yet migrated.
- Egypt footage and apartment photos in `D:/Lumax EGypT`; Instagram reels by the agency.
- No client testimonials, review scores, sales statistics or awards are on hand: do not invent them.

## Product Principles

1. Enter once, publish everywhere: the admin is the single source of truth for every listing.
2. The property is the hero: real photography leads, the interface frames it.
3. Two markets, one standard: Egypt listings get the same care and the same honesty as Czech ones (price in EUR, process explained).
4. Trust through specifics: concrete numbers, places, people and process instead of claims.
5. Calm luxury: premium without being loud; no pressure tactics.

## Accessibility & Inclusion

WCAG 2.2 AA contrast for text on the black-and-gold palette; usable on phones first.
