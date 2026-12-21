import type { Metadata } from "next";
import Link from "next/link";
import { cities, findListings } from "@/lib/listings";
import { parseSearch, withParams, type RawParams } from "@/lib/search";
import { SearchBar } from "@/components/SearchBar";
import { eurRate } from "@/lib/rates";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { IconArrow } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Nemovitosti v Egyptě",
  description: "Apartmány a vily u Rudého moře: Hurghada, Sahl Hasheesh, El Gouna. Ceny v EUR, celý proces koupě česky.",
};

const STEPS = [
  ["Výběr na dálku", "Pošleme vám nabídky podle rozpočtu, video z nemovitosti i z okolí a odpovíme na všechno česky."],
  ["Prohlídka", "Nemovitosti si projdete s námi na místě, nebo online přes videohovor, pokud zatím neletíte."],
  ["Rezervace a prověření", "Po výběru nemovitost rezervujete a ověřený advokát zkontroluje developera, vlastnictví i smlouvu."],
  ["Kupní smlouva a platba", "Smlouvu dostanete předem k přečtení. Platí se v EUR, platební podmínky určuje developer nebo prodávající."],
  ["Předání", "Převezmete klíče a se vším, co bude potřeba dál, vám poradíme."],
];

export default async function Egypt({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const { filter, values } = parseSearch(sp);
  // this page is Egypt only, whatever the query says
  const place = values.place?.startsWith("EG:") ? values.place : undefined;
  const price = values.price?.startsWith("EUR:") ? values.price : undefined;
  const egFilter = {
    ...filter,
    country: "EG" as const,
    offer: undefined, // Egypt is sale only
    city: place ? filter.city : undefined,
    priceMax: price ? filter.priceMax : undefined,
    priceMin: price ? filter.priceMin : undefined,
    priceCurrency: price ? ("EUR" as const) : undefined,
    eurRate: price ? await eurRate() : undefined,
  };
  const all = findListings({ country: "EG" });
  const sale = findListings(egFilter);
  const filtered = Object.keys(sp).length > 0;
  const base = { offer: values.offer, category: values.category, place, price, sort: values.sort === "new" ? undefined : values.sort, dostupnost: values.dostupnost };
  const inMarket = findListings({ ...egFilter, statuses: undefined });
  const reservedCount = inMarket.filter((l) => l.status === "reserved").length;
  const link = (patch: Record<string, string | undefined>) => `/egypt${withParams(base, patch)}#nabidka-egypt`;
  return (
    <>
      <section className="page-hero">
        <img src="/photos/hero-eg.webp" alt="Vila s osvětleným bazénem v Sahl Hasheesh večer" fetchPriority="high" />
        <div className="wrap">
          <nav className="crumbs" aria-label="Drobečková navigace">
            <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Egypt</span>
          </nav>
          <h1>Bydlení u Rudého moře</h1>
          <p className="lede">
            Hurghada, Sahl Hasheesh a El Gouna. Apartmány a vily, které jsme viděli na vlastní oči, s cenou v eurech a
            s celým postupem koupě vysvětleným česky.
          </p>
          <a href="#nabidka-egypt" className="btn btn-gold">
            {all.length} {pluralOffers(all.length)} v Egyptě
          </a>
        </div>
      </section>

      <section className="section-tight" aria-labelledby="postup">
        <div className="wrap">
          <div className="section-head">
            <h2 id="postup">Jak koupě v Egyptě probíhá</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ol className="steps">
            {STEPS.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="nabidka-egypt" id="nabidka-egypt" style={{ paddingTop: "var(--s-6)" }}>
        <div className="wrap">
          <div className="section-head">
            <h2>Aktuální nabídka v Egyptě</h2>
            <span className="rule" aria-hidden="true" />
            <Link href="/kontakt" className="link-arrow">
              Poradit s výběrem <IconArrow />
            </Link>
          </div>
          <div className="filters">
            <SearchBar czPlaces={[]} egPlaces={cities("EG")} values={{ ...values, place, price }} id="filtr-eg" market="EG" action="/egypt#nabidka-egypt" />
          </div>
          <div className="result-bar">
            <span>
              <strong className="tnum">{sale.length}</strong> {pluralOffers(sale.length)}
              {filtered ? (
                <>
                  {" "}
                  · <Link href="/egypt#nabidka-egypt">Zrušit filtr</Link>
                </>
              ) : null}
            </span>
            <nav className="avail" aria-label="Dostupnost">
              <Link href={link({ dostupnost: undefined })} aria-current={!values.dostupnost}>
                Vše <span className="tnum">{inMarket.length}</span>
              </Link>
              <Link href={link({ dostupnost: "volne" })} aria-current={values.dostupnost === "volne"}>
                Volné <span className="tnum">{inMarket.length - reservedCount}</span>
              </Link>
              <Link href={link({ dostupnost: "rezervovane" })} aria-current={values.dostupnost === "rezervovane"} data-kind="reserved">
                Rezervované <span className="tnum">{reservedCount}</span>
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
          {sale.length ? (
            <div className="cards">
              {sale.map((l, i) => (
                <ListingCard key={l.id} l={l} priority={i < 4} showCountry={false} />
              ))}
            </div>
          ) : (
            <p className="empty">
              Tomuhle filtru teď nic neodpovídá. <Link href="/egypt#nabidka-egypt">Zobrazit celou nabídku v Egyptě</Link> nebo nám napište, co hledáte.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
