import Link from "next/link";
import { findListings, places } from "@/lib/listings";
import { parseSearch, searchTerm, withParams, type RawParams } from "@/lib/search";
import { pluralOffers } from "@/lib/format";
import { SearchBar } from "./SearchBar";
import { ListingCard } from "./ListingCard";
import { TrackView } from "./Measure";
import { IconArrow } from "./icons";

/* Everything on offer in one market with its own filter: shared by the Czech and the Egyptian page. */

const COPY = {
  CZ: { path: "/cesko", id: "nabidka-cesko", where: "v České republice" },
  EG: { path: "/egypt", id: "nabidka-egypt", where: "v Egyptě" },
} as const;

export function MarketListings({ market, sp }: { market: "CZ" | "EG"; sp: RawParams }) {
  const { path, id, where } = COPY[market];
  const { filter, values } = parseSearch(sp);
  // one market only, whatever the query says
  const place = values.place?.startsWith(`${market}:`) ? values.place : undefined;
  const offer = market === "EG" ? undefined : filter.offer; // Egypt is sale only
  const search = {
    category: filter.category,
    sort: filter.sort,
    statuses: filter.statuses,
    country: market,
    offer,
    city: place ? filter.city : undefined,
    region: place ? filter.region : undefined,
  };
  const shown = findListings(search);
  const inMarket = findListings({ ...search, statuses: undefined });
  const reserved = inMarket.filter((l) => l.status === "reserved").length;
  const base = { offer, category: values.category, place, sort: values.sort === "new" ? undefined : values.sort, dostupnost: values.dostupnost };
  const link = (patch: Record<string, string | undefined>) => `${path}${withParams(base, patch)}#${id}`;
  const all = places(market);
  const term = searchTerm({ offer, category: values.category, place });
  return (
    <section className="section" id={id} aria-labelledby={`${id}-h`} style={{ paddingTop: "var(--s-6)" }}>
      {term ? <TrackView event={{ name: "search", term, country: market }} /> : null}
      <div className="wrap">
        <div className="section-head">
          <h2 id={`${id}-h`}>Aktuální nabídka {where}</h2>
          <span className="rule" aria-hidden="true" />
          <Link href="#hledam" className="link-arrow">
            Nenašli jste, co hledáte? <IconArrow />
          </Link>
        </div>
        <div className="filters">
          <SearchBar
            key={JSON.stringify(base)}
            czPlaces={market === "CZ" ? all : []}
            egPlaces={market === "EG" ? all : []}
            values={{ ...values, place }}
            id={`filtr-${market.toLowerCase()}`}
            market={market}
            action={`${path}#${id}`}
          />
        </div>
        <div className="result-bar">
          <span>
            <strong className="tnum">{shown.length}</strong> {pluralOffers(shown.length)}
            {Object.keys(sp).length ? (
              <>
                {" "}
                · <Link href={`${path}#${id}`}>Zrušit filtr</Link>
              </>
            ) : null}
          </span>
          <nav className="avail" aria-label="Dostupnost">
            <Link href={link({ dostupnost: undefined })} aria-current={!values.dostupnost}>
              Vše <span className="tnum">{inMarket.length}</span>
            </Link>
            <Link href={link({ dostupnost: "volne" })} aria-current={values.dostupnost === "volne"}>
              Volné <span className="tnum">{inMarket.length - reserved}</span>
            </Link>
            <Link href={link({ dostupnost: "rezervovane" })} aria-current={values.dostupnost === "rezervovane"} data-kind="reserved">
              Rezervované <span className="tnum">{reserved}</span>
            </Link>
          </nav>
          <nav className="sort" aria-label="Řazení">
            <Link href={link({ sort: undefined })} aria-current={values.sort === "new"}>
              Nejnovější
            </Link>
            <Link href={link({ sort: "price_asc" })} aria-current={values.sort === "price_asc"}>
              Nejlevnější
            </Link>
            <Link href={link({ sort: "price_desc" })} aria-current={values.sort === "price_desc"}>
              Nejdražší
            </Link>
          </nav>
        </div>
        {shown.length ? (
          <div className="cards">
            {shown.map((l, i) => (
              <ListingCard key={l.id} l={l} priority={i < 4} showCountry={false} />
            ))}
          </div>
        ) : (
          <p className="empty">
            Tomuhle filtru teď nic neodpovídá. <Link href={`${path}#${id}`}>Zobrazit celou nabídku {where}</Link> nebo nám níže napište, co hledáte.
          </p>
        )}
      </div>
    </section>
  );
}
