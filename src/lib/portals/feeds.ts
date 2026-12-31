import type { Listing } from "../listings";
import { openCoords } from "../spot";
import { CATEGORIES, CONDITIONS, FEATURES, OFFERS, OWNERSHIPS } from "../codebook";

/* Pull feeds: portals that import by downloading an XML file fetch these URLs on their own schedule.
   /feeds/lumax.xml          — universal feed for Czech portals that take a generic real-estate XML (Reality.cz, RealityMix, …)
   /feeds/propertyfinder.xml — Egypt listings in English for Property Finder Egypt (and similar regional portals)
   The exact element names each portal expects are confirmed when the agency opens the account; the mapping lives here. */

const x = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const site = () => process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";
const abs = (u: string) => (u.startsWith("http") ? u : site() + u);

const gps = (l: Listing) => {
  const c = openCoords(l);
  return c ? `<gps lat="${c.lat}" lng="${c.lng}"${l.hide_street ? ' priblizna="1"' : ""}/>` : "";
};

const tidy = (xml: string) => xml.replace(/\n\s*(?=\n)/g, "");

export function universalFeed(listings: Listing[]): string {
  const items = listings
    .map(
      (l) => `  <nemovitost id="${x(l.number)}" aktualizace="${x(l.updated_at)}">
    <url>${x(`${site()}/nemovitost/${l.slug}`)}</url>
    <typ_obchodu>${x(OFFERS[l.offer])}</typ_obchodu>
    <kategorie>${x(CATEGORIES[l.category])}</kategorie>
    <nazev>${x(l.title)}</nazev>
    <popis>${x(l.description)}</popis>
    <cena mena="${l.currency}" jednotka="${l.price_unit === "month" ? "mesic" : "celkem"}" skryta="${l.price_hidden ? 1 : 0}">${l.price_hidden ? "" : (l.price ?? "")}</cena>
    ${l.price_note ? `<poznamka_k_cene>${x(l.price_note)}</poznamka_k_cene>` : ""}
    <lokalita stat="${l.country}">
      <obec>${x(l.city)}</obec>
      ${l.district ? `<cast_obce>${x(l.district)}</cast_obce>` : ""}
      ${l.street && !l.hide_street ? `<ulice>${x(l.street)}</ulice>` : ""}
      ${gps(l)}
    </lokalita>
    ${l.area_usable ? `<plocha_uzitna>${l.area_usable}</plocha_uzitna>` : ""}
    ${l.area_plot ? `<plocha_pozemku>${l.area_plot}</plocha_pozemku>` : ""}
    ${l.area_built ? `<plocha_zastavena>${l.area_built}</plocha_zastavena>` : ""}
    ${l.disposition ? `<dispozice>${x(l.disposition)}</dispozice>` : ""}
    ${l.floor !== null ? `<podlazi>${l.floor}</podlazi>` : ""}
    ${l.energy_class ? `<penb>${x(l.energy_class)}</penb>` : ""}
    ${l.ownership ? `<vlastnictvi>${x(OWNERSHIPS[l.ownership as keyof typeof OWNERSHIPS] ?? l.ownership)}</vlastnictvi>` : ""}
    ${l.condition ? `<stav>${x(CONDITIONS[l.condition as keyof typeof CONDITIONS] ?? l.condition)}</stav>` : ""}
    <vybaveni>${l.features.map((f) => `<polozka>${x(FEATURES[f])}</polozka>`).join("")}</vybaveni>
    <makler jmeno="${x(l.broker_name)}" telefon="${x(l.broker_phone)}" email="${x(l.broker_email)}"/>
    <fotografie>${l.images.map((i, n) => `<foto poradi="${n + 1}">${x(abs(i.url))}</foto>`).join("")}</fotografie>
    ${l.plans.length ? `<pudorysy>${l.plans.map((p, n) => `<pudorys poradi="${n + 1}">${x(abs(p.url))}</pudorys>`).join("")}</pudorysy>` : ""}
    ${l.video_url ? `<video>${x(l.video_url)}</video>` : ""}
    ${l.video_file ? `<video_soubor>${x(abs(l.video_file))}</video_soubor>` : ""}
    ${l.tour_url ? `<prohlidka_3d>${x(l.tour_url)}</prohlidka_3d>` : ""}
  </nemovitost>`,
    )
    .join("\n");
  return tidy(`<?xml version="1.0" encoding="UTF-8"?>
<nemovitosti kancelar="LUMAX REALITY s.r.o." ico="24983748" vygenerovano="${new Date().toISOString()}">
${items}
</nemovitosti>
`);
}

const PF_TYPE: Record<string, string> = { flat: "AP", house: "VH", land: "LP", commercial: "RE", recreation: "VH", other: "AP" };

export function propertyFinderFeed(listings: Listing[]): string {
  const items = listings
    .map((l) => {
      const bedrooms = l.disposition ? parseInt(l.disposition, 10) - (/kk/.test(l.disposition) ? 1 : 0) : null;
      return `  <property last_update="${x(l.updated_at)}">
    <reference_number>LUMAX-${x(l.number)}</reference_number>
    <offering_type>${l.category === "commercial" ? "C" : "R"}${l.offer === "rent" ? "R" : "S"}</offering_type>
    <property_type>${PF_TYPE[l.category]}</property_type>
    <price>${l.price_hidden ? "" : (l.price ?? "")}</price>
    <price_currency>${l.currency}</price_currency>
    <city>Red Sea</city>
    <community>${x(l.city)}</community>
    <sub_community>${x(l.district ?? "")}</sub_community>
    <title_en>${x(l.title_en || l.title)}</title_en>
    <description_en>${x(l.description_en || l.description)}</description_en>
    <size>${l.area_usable ?? l.area_built ?? ""}</size>
    ${bedrooms && bedrooms > 0 ? `<bedroom>${bedrooms}</bedroom>` : "<bedroom>studio</bedroom>"}
    <furnished>${l.furnished === "yes" ? "Yes" : l.furnished === "partly" ? "Partly" : "No"}</furnished>
    <agent><name>${x(l.broker_name)}</name><email>${x(l.broker_email)}</email><phone>${x(l.broker_phone)}</phone></agent>
    <photo>${l.images.map((i) => `<url>${x(abs(i.url))}</url>`).join("")}</photo>
  </property>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<list last_update="${new Date().toISOString()}" listing_count="${listings.length}">
${items}
</list>
`;
}
