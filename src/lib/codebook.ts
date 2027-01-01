/* Shared vocabulary for listings: the keys stored in the database and their Czech labels.
   Portal adapters map these same keys to each portal's own codes. */

export const OFFERS = { sale: "Prodej", rent: "Pronájem" } as const;
export type Offer = keyof typeof OFFERS;

export const CATEGORIES = {
  flat: "Byty",
  house: "Rodinné domy",
  land: "Pozemky",
  commercial: "Komerční",
  recreation: "Rekreační",
  other: "Ostatní",
} as const;
export type Category = keyof typeof CATEGORIES;

export const COUNTRIES = { CZ: "Česká republika", EG: "Egypt" } as const;
export type Country = keyof typeof COUNTRIES;

export const STATUSES = {
  draft: "Rozpracováno",
  active: "Aktivní",
  reserved: "Rezervováno",
  sold: "Realizováno",
  paused: "Odloženo",
  cancelled: "Storno",
  archived: "Archiv",
} as const;
export type Status = keyof typeof STATUSES;

/** Statuses that exist only inside the office: never on the web, in the feeds or on the portals. */
export const INTERNAL_STATUSES: Status[] = ["draft", "paused", "cancelled", "archived"];
/** What the public detail page may show (realised listings stay as references). */
export const VISIBLE_STATUSES: Status[] = ["active", "reserved", "sold"];

export const CONDITIONS = {
  new: "Novostavba",
  very_good: "Velmi dobrý",
  good: "Dobrý",
  after_renovation: "Po rekonstrukci",
  before_renovation: "Před rekonstrukcí",
  in_construction: "Ve výstavbě",
} as const;

export const CONSTRUCTIONS = {
  brick: "Cihlová",
  panel: "Panelová",
  wood: "Dřevostavba",
  stone: "Kamenná",
  mixed: "Smíšená",
  other: "Jiná",
} as const;

export const OWNERSHIPS = { personal: "Osobní", cooperative: "Družstevní", state: "Státní / obecní" } as const;
export const FURNISHED = { yes: "Vybaveno", partly: "Částečně vybaveno", no: "Nevybaveno" } as const;
export const ENERGY = ["A", "B", "C", "D", "E", "F", "G"] as const;

export const DISPOSITIONS = [
  "1+kk", "1+1", "2+kk", "2+1", "3+kk", "3+1", "4+kk", "4+1", "5+kk", "5+1", "6 a více", "atypický",
] as const;

export const FEATURES = {
  balcony: "Balkon",
  terrace: "Terasa",
  garden: "Zahrada",
  pool: "Bazén",
  sea_view: "Výhled na moře",
  garage: "Garáž",
  parking: "Parkování",
  lift: "Výtah",
  cellar: "Sklep",
  private_beach: "Soukromá pláž",
} as const;
export type Feature = keyof typeof FEATURES;

export const PORTALS = {
  sreality: { label: "Sreality.cz", kind: "push", countries: ["CZ", "EG"] },
  idnes: { label: "Reality.iDNES.cz", kind: "push", countries: ["CZ", "EG"] },
  feed: { label: "XML feed (Reality.cz, RealityMix a další)", kind: "feed", countries: ["CZ", "EG"] },
  propertyfinder: { label: "Property Finder Egypt", kind: "feed", countries: ["EG"] },
  poski: { label: "Poski REAL", kind: "push", countries: ["CZ", "EG"] },
} as const;

/** Portals Poski REAL publishes to by itself: for a listing kept in Poski, this website leaves them alone so nothing appears twice. */
export const POSKI_HANDLED: PortalKey[] = ["sreality", "idnes", "poski"];
export type PortalKey = keyof typeof PORTALS;

export const EXPORT_STATES = {
  queued: "Ve frontě",
  live: "Zveřejněno",
  in_feed: "Ve feedu",
  removed: "Staženo",
  dry_run: "Čeká na přístup",
  error: "Chyba",
  skipped: "Nevztahuje se",
} as const;
export type ExportState = keyof typeof EXPORT_STATES;
