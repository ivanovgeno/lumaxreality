/* Czech regions (kraje). A listing carries its region once the broker picks it; for older listings and imports
   without one it is told from the town. A town missing here simply has no region until the broker chooses it. */

export const CZ_REGIONS = [
  "Hlavní město Praha",
  "Středočeský kraj",
  "Jihočeský kraj",
  "Plzeňský kraj",
  "Karlovarský kraj",
  "Ústecký kraj",
  "Liberecký kraj",
  "Královéhradecký kraj",
  "Pardubický kraj",
  "Kraj Vysočina",
  "Jihomoravský kraj",
  "Olomoucký kraj",
  "Zlínský kraj",
  "Moravskoslezský kraj",
] as const;
export type CzRegion = (typeof CZ_REGIONS)[number];

const TOWNS: Partial<Record<CzRegion, string[]>> = {
  "Hlavní město Praha": ["Praha"],
  "Středočeský kraj": ["Mladá Boleslav", "Mečeříž", "Kolín", "Kutná Hora", "Nymburk", "Poděbrady", "Kladno", "Benátky nad Jizerou"],
  "Liberecký kraj": ["Turnov", "Liberec", "Jablonec nad Nisou", "Semily", "Česká Lípa"],
  "Královéhradecký kraj": [
    "Hradec Králové", "Jaroměř", "Nové Město nad Metují", "Náchod", "Velichovky", "Hořice", "Slavoňov", "Čermná nad Orlicí",
    "Dvůr Králové nad Labem", "Trutnov", "Bystré", "Vlkov", "Smržov", "Česká Skalice", "Hronov", "Červený Kostelec", "Police nad Metují",
    "Broumov", "Dobruška", "Opočno", "Rychnov nad Kněžnou", "Kostelec nad Orlicí", "Týniště nad Orlicí", "Vamberk", "Jičín", "Nová Paka",
    "Hostinné", "Vrchlabí", "Úpice", "Nový Bydžov", "Smiřice", "Třebechovice pod Orebem", "Chlumec nad Cidlinou",
  ],
  "Pardubický kraj": ["Pardubice", "Chrudim", "Litomyšl", "Trstěnice", "Svitavy", "Vysoké Mýto", "Ústí nad Orlicí", "Choceň", "Česká Třebová", "Holice", "Přelouč"],
};

const BY_TOWN = new Map(Object.entries(TOWNS).flatMap(([r, towns]) => towns!.map((t) => [t.toLowerCase(), r as CzRegion] as const)));

export const isRegion = (s: string | null | undefined): s is CzRegion => !!s && (CZ_REGIONS as readonly string[]).includes(s);

/** "Královéhradecký", "královéhradecký kraj", "Praha", "Vysočina" → the full name. */
function normalize(s: string): CzRegion | null {
  const k = s.toLowerCase().replace(/\bkraj\b/g, "").trim();
  return k ? (CZ_REGIONS.find((r) => r.toLowerCase().replace("hlavní město ", "").replace(/\bkraj\b/g, "").trim() === k.replace("hlavní město ", "")) ?? null) : null;
}

export function regionOf(l: { country?: string; region?: string | null; city?: string | null }): CzRegion | null {
  if (l.country === "EG") return null;
  const own = l.region ? normalize(l.region) : null;
  if (own) return own;
  const town = (l.city ?? "").toLowerCase().trim();
  // "Slavoňov – Blažkov", "Trstěnice u Litomyšle", "Praha 6"
  return BY_TOWN.get(town) ?? BY_TOWN.get(town.split(/\s+[–-]\s+|\s+u\s+|\s+\d/)[0]) ?? null;
}
