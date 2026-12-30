import type { Metadata } from "next";
import { photoMark, previewOf } from "@/lib/preview";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { findListings, places } from "@/lib/listings";
import { parseSearch, searchTerm, withParams, type RawParams } from "@/lib/search";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { SearchBar } from "@/components/SearchBar";
import { TrackView } from "@/components/Measure";
import { eurRate } from "@/lib/rates";
import { BuyerSection } from "@/components/BuyerSection";

export const dynamic = "force-dynamic";
/** The picture is made of current photos, so its address follows them. */
export const generateMetadata = (): Metadata =>
  pageMeta({
    path: "/nabidka",
    preview: "nabidka",
    version: photoMark(previewOf(["nabidka"])!.photos),
    title: "Nemovitosti na prodej a k pronájmu",
    description: "Aktuální nabídka LUMAX Reality: domy, byty, pozemky a komerční prostory v České republice, apartmány a vily u Rudého moře v Egyptě.",
  });

export default async function Nabidka({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const { filter: parsed, values } = parseSearch(sp);
  // Egypt is sale only: a rent choice carried over from another tab does not apply there
  const base0 = parsed.country === "EG" ? { ...parsed, offer: undefined } : parsed;
  const filter = base0.priceCurrency ? { ...base0, eurRate: await eurRate() } : base0;
  const listings = findListings(filter);
  const base = {
    offer: values.offer,
    category: values.category,
    place: values.place,
    price: values.price,
    country: values.place ? undefined : values.country,
    sort: values.sort === "new" ? undefined : values.sort,
    dostupnost: values.dostupnost,
  };
  // counts for the availability switch, over the same search without the availability part
  const all = findListings({ ...filter, statuses: undefined });
  const reservedCount = all.filter((l) => l.status === "reserved").length;
  const avail = (d?: string) => `/nabidka${withParams(base, { dostupnost: d })}`;
  const countryTab = (c?: "CZ" | "EG") =>
    withParams(base, { country: c, place: undefined, price: undefined, offer: c === "EG" ? undefined : base.offer });
  const heading =
    filter.country === "EG" ? "Nemovitosti v Egyptě" : filter.country === "CZ" ? "Nemovitosti v České republice" : "Nabídka nemovitostí";

  const term = searchTerm(values);
  return (
    <>
      {term ? <TrackView event={{ name: "search", term, country: filter.country }} /> : null}
      <div className="wrap">
        <header className="page-head">
          <h1>{heading}</h1>
        </header>

        <div className="filters">
          <div className="tabs" role="list">
            <Link role="listitem" className="tab" href={`/nabidka${countryTab()}`} aria-current={!filter.country}>
              Vše
            </Link>
            <Link role="listitem" className="tab" href={`/nabidka${countryTab("CZ")}`} aria-current={filter.country === "CZ"}>
              Česká republika
            </Link>
            <Link role="listitem" className="tab" href={`/nabidka${countryTab("EG")}`} aria-current={filter.country === "EG"}>
              Egypt
            </Link>
          </div>
          <SearchBar
            key={filter.country ?? "all"}
            czPlaces={places("CZ")}
            egPlaces={places("EG")}
            values={values}
            id="filtr"
            market={filter.country}
          />
        </div>

        <div className="result-bar">
          <span>
            <strong className="tnum">{listings.length}</strong> {pluralOffers(listings.length)}
          </span>
          <nav className="avail" aria-label="Dostupnost">
            <Link href={avail()} aria-current={!values.dostupnost}>
              Vše <span className="tnum">{all.length}</span>
            </Link>
            <Link href={avail("volne")} aria-current={values.dostupnost === "volne"}>
              Volné <span className="tnum">{all.length - reservedCount}</span>
            </Link>
            <Link href={avail("rezervovane")} aria-current={values.dostupnost === "rezervovane"} data-kind="reserved">
              Rezervované <span className="tnum">{reservedCount}</span>
            </Link>
          </nav>
          <nav className="sort" aria-label="Řazení">
            <Link href={`/nabidka${withParams(base, { sort: undefined })}`} aria-current={values.sort === "new"}>
              Nejnovější
            </Link>
            <Link href={`/nabidka${withParams(base, { sort: "price_asc" })}`} aria-current={values.sort === "price_asc"}>
              Nejlevnější
            </Link>
            <Link href={`/nabidka${withParams(base, { sort: "price_desc" })}`} aria-current={values.sort === "price_desc"}>
              Nejdražší
            </Link>
          </nav>
        </div>

        {listings.length ? (
          <div className="cards section-tight" style={{ paddingTop: 0 }}>
            {listings.map((l, i) => (
              <ListingCard key={l.id} l={l} priority={i < 4} showCountry={!filter.country} />
            ))}
          </div>
        ) : (
          <div className="empty" style={{ marginBottom: "var(--s-9)" }}>
            <h2>Tomuhle výběru teď nic neodpovídá</h2>
            <p>Zkuste uvolnit lokalitu. Nebo nám řekněte, co hledáte, a dáme vědět, jakmile se objeví.</p>
            <Link href="#hledam" className="btn btn-line">
              Napsat, co hledám
            </Link>
          </div>
        )}
      </div>
      <BuyerSection place={values.place ?? filter.country ?? "CZ"} offer={filter.offer} category={values.category} />
    </>
  );
}
