import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findListings, getListingBySlug, type Listing } from "@/lib/listings";
import { priceGuide, formatArea, formatPrice, kindLabel, mainArea, place } from "@/lib/format";
import { regionOf } from "@/lib/regions";
import { eurRate } from "@/lib/rates";
import {
  CONDITIONS,
  CONSTRUCTIONS,
  FEATURES,
  FURNISHED,
  OWNERSHIPS,
  VISIBLE_STATUSES } from "@/lib/codebook";
import { Gallery } from "@/components/Gallery";
import { TourViewer } from "@/components/TourViewer";
import { isPdf, matterportEmbed, matterportId, videoSource } from "@/lib/media";
import { getUser } from "@/lib/users";
import { LeadForm } from "@/components/LeadForm";
import { BuyerSection } from "@/components/BuyerSection";
import { ListingCard } from "@/components/ListingCard";
import { IconCheck, IconCube, IconMail, IconPhone, IconPin, IconPlay } from "@/components/icons";
import { LocationMap } from "@/components/LocationMap";
import { MortgageCalc } from "@/components/MortgageCalc";
import { clip, jsonLdHtml, pageMeta, siteUrl } from "@/lib/seo";
import { photoMark } from "@/lib/preview";
import { TrackView } from "@/components/Measure";
import { listingInfo } from "@/lib/ads-feeds";
import { mapSpot } from "@/lib/geocode";
import { getContent, monthlyPayment } from "@/lib/content";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

// only a free listing opens; reserved and realised ones get a short notice, internal statuses (odloženo, storno…) a 404
const visible = (l: Listing | null) => l && VISIBLE_STATUSES.includes(l.status);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const l = getListingBySlug((await params).slug);
  if (!visible(l)) return { title: "Nemovitost nenalezena" };
  if (l!.status !== "active") return { title: l!.status === "sold" ? "Realizovaná nemovitost" : "Rezervovaná nemovitost", robots: { index: false } };
  const start = `${formatPrice(l!)}, ${place(l!)}. `;
  return pageMeta({
    path: `/nemovitost/${l!.slug}`,
    preview: `nemovitost/${l!.number}`,
    version: photoMark([l!.title, formatPrice(l!), place(l!), l!.images[0]?.url ?? ""]),
    title: l!.title,
    description: start + clip(l!.description, 158 - start.length),
  });
}

const CATEGORY_ONE = { flat: "Byt", house: "Rodinný dům", land: "Pozemek", commercial: "Komerční", recreation: "Rekreační objekt", other: "Ostatní" } as const;

const label = (map: Record<string, string>, v: string | null) => (v ? (map[v] ?? v) : null);

/** An old link to a listing that is no longer free: nothing about the property, only the way on. */
function Unavailable({ l }: { l: Listing }) {
  const reserved = l.status === "reserved";
  return (
    <>
      <div className="wrap">
        <header className="page-head">
          <h1>{reserved ? "Tato nemovitost je rezervovaná" : l.offer === "rent" ? "Tuto nemovitost jsme už pronajali" : "Tuto nemovitost jsme už prodali"}</h1>
          <p className="lede">Podívejte se na volné nabídky, nebo nám napište, co hledáte. Ozveme se, jakmile se objeví podobná.</p>
          <div className="cta-row" style={{ marginTop: "var(--s-5)" }}>
            <Link href={l.country === "EG" ? "/egypt?dostupnost=volne#nabidka-egypt" : "/cesko?dostupnost=volne#nabidka-cesko"} className="btn btn-gold">
              Zobrazit volné nabídky
            </Link>
          </div>
        </header>
      </div>
      <BuyerSection place={l.country === "EG" ? `EG:${l.district || l.city}` : regionOf(l) ? `CZ:${regionOf(l)}` : "CZ"} offer={l.offer} category={l.category} />
    </>
  );
}

export default async function Detail({ params }: Params) {
  const l = getListingBySlug((await params).slug);
  if (!visible(l)) notFound();
  const x = l!;
  if (x.status !== "active") return <Unavailable l={x} />;
  const rate = x.currency === "EUR" || x.country === "EG" ? await eurRate() : null;
  const guide = priceGuide(x, rate);
  const video = videoSource(x.video_url);
  const ownVideo = x.video_file;
  const mp = matterportId(x.tour_url);
  const broker = x.broker_id ? getUser(x.broker_id) : null;
  const spot = await mapSpot(x);
  // mortgage: Czech sale with a public total price, once the office has set the rate
  const m = getContent("mortgage");
  const mortgage =
    x.country === "CZ" && x.offer === "sale" && x.currency === "CZK" && x.price_unit === "total" && x.price && !x.price_hidden && m.rate
      ? { ...m, rate: m.rate, price: x.price }
      : null;
  const jumps = [
    x.plans.length ? { href: "#pudorys", label: x.plans.length > 1 ? `Půdorysy (${x.plans.length})` : "Půdorys" } : null,
    spot ? { href: "#mapa", label: "Mapa" } : null,
    mortgage ? { href: "#hypoteka", label: "Hypotéka" } : null,
  ].filter((j): j is { href: string; label: string } => !!j);
  const fromMonthly = mortgage ? monthlyPayment((mortgage.price * mortgage.ltv) / 100, mortgage.rate, mortgage.years) : null;

  const params_: [string, string | null][] = [
    ["Číslo zakázky", x.number],
    ["Typ", kindLabel(x)],
    ["Dispozice", x.disposition],
    ["Užitná plocha", formatArea(x.area_usable)],
    ["Plocha pozemku", formatArea(x.area_plot)],
    ["Zastavěná plocha", formatArea(x.area_built)],
    ["Podlaží", x.floor !== null ? (x.floors_total ? `${x.floor}. z ${x.floors_total}` : `${x.floor}.`) : null],
    ["Stav", label(CONDITIONS, x.condition)],
    ["Konstrukce", label(CONSTRUCTIONS, x.construction)],
    ["Vlastnictví", label(OWNERSHIPS, x.ownership)],
    ["Vybavení", label(FURNISHED, x.furnished)],
    ["Rok výstavby", x.year_built ? String(x.year_built) : null],
    ["Energetická třída", x.energy_class ? `PENB ${x.energy_class}` : null],
  ];

  const facts: [string, string | null][] = [
    ["Typ", CATEGORY_ONE[x.category]],
    ["Plocha", mainArea(x)],
    ["Dispozice", x.disposition],
    ["Lokalita", x.country === "EG" ? (x.district ?? x.city) : x.city],
  ];

  const similar = findListings({ country: x.country, statuses: ["active"], limit: 5 })
    .filter((s) => s.id !== x.id)
    .slice(0, 4);

  const site = siteUrl();
  const url = `${site}/nemovitost/${x.slug}`;
  const area = x.area_usable ?? x.area_built;
  const country = x.country === "EG" ? { href: "/egypt", label: "Egypt" } : { href: "/cesko", label: "Česká republika" };
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "RealEstateListing",
        "@id": url,
        url,
        name: x.title,
        description: clip(x.description, 500),
        image: x.images.slice(0, 10).map((i) => new URL(i.url, site).href),
        datePosted: x.published_at ?? undefined,
        dateModified: x.updated_at,
        about: {
          "@type": x.category === "flat" ? "Apartment" : x.category === "house" ? "House" : "Place",
          name: x.title,
          address: { "@type": "PostalAddress", addressLocality: x.city, addressCountry: x.country },
          ...(area && (x.category === "flat" || x.category === "house") ? { floorSize: { "@type": "QuantitativeValue", value: area, unitCode: "MTK" } } : {}),
        },
        offers:
          x.price && !x.price_hidden
            ? {
                "@type": "Offer",
                url,
                price: x.price,
                priceCurrency: x.currency,
                availability: "https://schema.org/InStock",
                businessFunction: `http://purl.org/goodrelations/v1#${x.offer === "rent" ? "LeaseOut" : "Sell"}`,
                offeredBy: { "@type": "RealEstateAgent", name: "LUMAX Reality", url: `${site}/` },
              }
            : undefined,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Nabídka", item: `${site}/nabidka` },
          { "@type": "ListItem", position: 2, name: country.label, item: site + country.href },
          { "@type": "ListItem", position: 3, name: x.title },
        ],
      },
    ],
  };

  return (
    <>
      <TrackView event={{ name: "listing", listing: listingInfo(x) }} />
      <div className="wrap" style={{ paddingTop: "var(--s-5)" }}>
        <div className="gallery-wrap">
          <Gallery images={x.images} title={x.title} />
          {ownVideo || video || x.tour_url ? (
            <div className="gallery-media">
              {ownVideo || video ? (
                <a href="#video">
                  <IconPlay /> Video
                </a>
              ) : null}
              {x.tour_url ? (
                <a href="#prohlidka-3d">
                  <IconCube /> 3D prohlídka
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="wrap detail">
        <article>
          {x.country === "EG" && x.cz_seller ? <p className="cz-seller">Přímo od českého prodávajícího</p> : null}
          <h1>{x.title}</h1>
          <p className="where">
            <IconPin /> {place(x)}
          </p>
          {/* on phones the price box sits far below, so the price is repeated under the title */}
          <div className="price-inline tnum" aria-hidden="true">
            <strong>{formatPrice(x)}</strong>
            {guide ? (
              <span>
                {guide.approx ? `${guide.approx} · ` : ""}
                {guide.pay.toLowerCase()}
              </span>
            ) : null}
          </div>
          <dl className="facts-row tnum">
            {facts
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>

          {jumps.length ? (
            <nav className="media-jump" aria-label="Média k nemovitosti">
              {jumps.map((j) => (
                <a key={j.href} href={j.href}>
                  {j.href === "#video" ? <IconPlay /> : null}
                  {j.label}
                </a>
              ))}
            </nav>
          ) : null}

          {ownVideo || video ? (
            <section id="video" className="media-sec" aria-labelledby="video-h">
              <h2 id="video-h">Video</h2>
              {ownVideo ? (
                <div className="media-stage" data-shape={x.video_orientation}>
                  {x.images[0] ? <img className="media-glow" src={x.images[0].url} alt="" aria-hidden="true" loading="lazy" /> : null}
                  <div className="media-frame" data-shape={x.video_orientation}>
                    <video src={ownVideo} controls playsInline preload="metadata" poster={x.images[0]?.url} />
                  </div>
                </div>
              ) : video && video.kind !== "link" && video.kind !== "file" ? (
                <div className="media-stage" data-shape={x.video_orientation}>
                  {x.images[0] ? <img className="media-glow" src={x.images[0].url} alt="" aria-hidden="true" loading="lazy" /> : null}
                  <div className="media-frame" data-shape={x.video_orientation}>
                    <iframe
                      src={video.embed}
                      title={`Video: ${x.title}`}
                      loading="lazy"
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : null}
              {ownVideo && video && video.kind !== "file" ? (
                <a className="link-arrow" href={video.kind === "link" ? video.href : video.watch} rel="noopener" target="_blank">
                  Další video
                </a>
              ) : !ownVideo && video?.kind === "link" ? (
                <a className="btn btn-line" href={video.href} rel="noopener" target="_blank">
                  <IconPlay /> Přehrát video
                </a>
              ) : null}
            </section>
          ) : null}

          {x.tour_url ? (
            <section id="prohlidka-3d" className="media-sec" aria-labelledby="tour-h">
              <h2 id="tour-h">3D prohlídka</h2>
              {mp ? (
                <TourViewer embed={matterportEmbed(mp)} poster={x.images[1]?.url ?? x.images[0]?.url} title={x.title} />
              ) : (
                <a className="btn btn-line" href={x.tour_url} rel="noopener" target="_blank">
                  Otevřít 3D prohlídku
                </a>
              )}
            </section>
          ) : null}

          <div className="prose">
            {x.description
              .split(/\n{2,}|\n/)
              .filter(Boolean)
              .map((p, i) => (
                <p key={i}>{p}</p>
              ))}
          </div>

          {x.features.length ? (
            <>
              <h2>Vybavení</h2>
              <div className="feature-tags">
                {x.features.map((f) => (
                  <span key={f}>
                    <IconCheck /> {FEATURES[f]}
                  </span>
                ))}
              </div>
            </>
          ) : null}

          <h2>Parametry</h2>
          <dl className="params tnum">
            {params_
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>

          {x.plans.length ? (
            <section id="pudorys" className="media-sec" aria-labelledby="plan-h">
              <h2 id="plan-h">{x.plans.length > 1 ? "Půdorysy" : "Půdorys"}</h2>
              <ul className="plans">
                {x.plans.map((p, i) => (
                  <li key={p.id}>
                    <a href={p.url} target="_blank" rel="noopener">
                      {isPdf(p.url) ? (
                        <span className="plan-pdf">
                          PDF
                          <small>Otevřít půdorys {x.plans.length > 1 ? i + 1 : ""}</small>
                        </span>
                      ) : (
                        <img src={p.url} alt={x.plans.length > 1 ? `Půdorys ${i + 1}` : "Půdorys"} loading="lazy" />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {spot ? <LocationMap spot={spot} place={place(x)} country={x.country} /> : null}
          {mortgage ? (
            <MortgageCalc price={mortgage.price} rate={mortgage.rate} ltv={mortgage.ltv} years={mortgage.years} advisor={mortgage.advisor} phone={mortgage.phone} url={mortgage.url} />
          ) : null}
        </article>

        <aside className="aside">
          <div className="price-box">
            <div className="label">Cena</div>
            <div className="price tnum">{formatPrice(x)}</div>
            {guide ? (
              <div className="price-eur">
                <span className="pay-eur">{guide.pay}</span>
                {guide.approx ? (
                  <span className="tnum">
                    {guide.approx} <small>orientačně podle kurzu ČNB {rate!.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} Kč/€</small>
                  </span>
                ) : null}
              </div>
            ) : null}
            {x.price_note ? <div className="note">{x.price_note}</div> : null}
            {fromMonthly ? (
              <a className="price-mortgage tnum" href="#hypoteka">
                Splátka hypotéky cca {Math.round(fromMonthly).toLocaleString("cs-CZ")} Kč měsíčně
              </a>
            ) : null}
            <div className="num tnum">Číslo zakázky {x.number}</div>
          </div>
          <div className="form-card" id="poptavka">
            <h3>Mám zájem o prohlídku</h3>
            <div className="agent">
              {broker?.photo_url ? <img src={broker.photo_url} alt="" /> : null}
              <div>
                <strong>{x.broker_name}</strong>
                <span>{broker?.title ?? "realitní makléř"}</span>
                <a className="tnum" href={`tel:${x.broker_phone.replace(/\s/g, "")}`}>
                  {x.broker_phone}
                </a>
                {broker?.languages ? <span>Mluví: {broker.languages}</span> : null}
              </div>
            </div>
            <LeadForm
              kind="enquiry"
              listingId={x.id}
              defaultMessage={`Dobrý den, mám zájem o nemovitost č. ${x.number}. Prosím o více informací.`}
              submitLabel="Odeslat poptávku"
            />
          </div>
        </aside>
      </div>

      <div className="mobile-cta">
        <a className="btn btn-line" href={`tel:${x.broker_phone.replace(/\s/g, "")}`}>
          <IconPhone /> Zavolat
        </a>
        <a className="btn btn-gold" href="#poptavka">
          Mám zájem
        </a>
      </div>

      {similar.length ? (
        <section className="section-tight" aria-labelledby="podobne" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="section-head">
              <h2 id="podobne">Další nabídky {x.country === "EG" ? "v Egyptě" : "v České republice"}</h2>
              <span className="rule" aria-hidden="true" />
            </div>
            <div className="cards">
              {similar.map((s) => (
                <ListingCard key={s.id} l={s} showCountry={false} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(jsonLd)} />
    </>
  );
}
