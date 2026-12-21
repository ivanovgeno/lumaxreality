import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findListings, getListingBySlug, type Listing } from "@/lib/listings";
import { priceGuide, formatArea, formatPrice, kindLabel, mainArea, place } from "@/lib/format";
import { eurRate } from "@/lib/rates";
import {
  CONDITIONS,
  CONSTRUCTIONS,
  COUNTRIES,
  FEATURES,
  FURNISHED,
  OWNERSHIPS,
  STATUSES, VISIBLE_STATUSES } from "@/lib/codebook";
import { Gallery } from "@/components/Gallery";
import { TourViewer } from "@/components/TourViewer";
import { isPdf, matterportEmbed, matterportId, videoSource } from "@/lib/media";
import { getUser } from "@/lib/users";
import { LeadForm } from "@/components/LeadForm";
import { ListingCard } from "@/components/ListingCard";
import { IconCheck, IconCube, IconMail, IconPhone, IconPin, IconPlay } from "@/components/icons";
import { LocationMap } from "@/components/LocationMap";
import { MortgageCalc } from "@/components/MortgageCalc";
import { mapSpot } from "@/lib/geocode";
import { getContent, monthlyPayment } from "@/lib/content";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

// whitelist: a new internal status (odloženo, storno…) must never open a public page
const visible = (l: Listing | null) => l && VISIBLE_STATUSES.includes(l.status);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const l = getListingBySlug((await params).slug);
  if (!visible(l)) return { title: "Nemovitost nenalezena" };
  return {
    title: l!.title,
    description: `${formatPrice(l!)} · ${place(l!)}. ${l!.description.slice(0, 140)}`,
    openGraph: { images: l!.images[0] ? [l!.images[0].url] : [] },
  };
}

const CATEGORY_ONE = { flat: "Byt", house: "Rodinný dům", land: "Pozemek", commercial: "Komerční", recreation: "Rekreační objekt", other: "Ostatní" } as const;

const label = (map: Record<string, string>, v: string | null) => (v ? (map[v] ?? v) : null);

export default async function Detail({ params }: Params) {
  const l = getListingBySlug((await params).slug);
  if (!visible(l)) notFound();
  const x = l!;
  const sold = x.status === "sold";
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
    !sold && x.country === "CZ" && x.offer === "sale" && x.currency === "CZK" && x.price_unit === "total" && x.price && !x.price_hidden && m.rate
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

  const similar = findListings({ country: x.country, limit: 5 })
    .filter((s) => s.id !== x.id)
    .slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: x.title,
    url: `${process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz"}/nemovitost/${x.slug}`,
    image: x.images.map((i) => i.url),
    datePosted: x.published_at,
    offers: x.price && !x.price_hidden ? { "@type": "Offer", price: x.price, priceCurrency: x.currency } : undefined,
    address: { "@type": "PostalAddress", addressLocality: x.city, addressCountry: x.country },
  };

  return (
    <>
      <div className="wrap" style={{ paddingTop: "var(--s-5)" }}>
        <nav className="crumbs" aria-label="Drobečková navigace">
          <Link href="/">Úvod</Link> <span aria-hidden="true">/</span>
          <Link href={x.country === "EG" ? "/egypt" : "/nabidka?country=CZ"}>{COUNTRIES[x.country]}</Link>
          <span aria-hidden="true">/</span> <span>{x.number}</span>
        </nav>
        <div className="gallery-wrap">
          <Gallery images={x.images} title={x.title} />
          {x.status === "reserved" ? <span className="reserved-band">Rezervováno</span> : null}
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
          {x.status === "reserved" ? (
            <div className="status-banner" role="status">
              <strong>Rezervováno</strong>
              <p>Na tuto nemovitost je podepsaná rezervace. Pokud by obchod nebyl dokončen, ozveme se vám jako prvním: stačí nechat kontakt.</p>
            </div>
          ) : sold ? (
            <div className="status-banner" data-kind="sold" role="status">
              <strong>Realizováno</strong>
              <p>{x.offer === "rent" ? "Tuto nemovitost jsme už pronajali." : "Tuto nemovitost jsme už prodali."} Podívejte se na aktuální nabídku.</p>
            </div>
          ) : null}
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
                <video className="media-frame" data-shape={x.video_orientation} src={ownVideo} controls playsInline preload="metadata" poster={x.images[0]?.url} />
              ) : video && video.kind !== "link" && video.kind !== "file" ? (
                <div className="media-frame" data-shape={x.video_orientation}>
                  <iframe
                    src={video.embed}
                    title={`Video: ${x.title}`}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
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
            <div className="label">{sold ? STATUSES.sold : x.status === "reserved" ? "Rezervováno" : "Cena"}</div>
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
          {!sold ? (
            <div className="form-card" id="poptavka">
              <h3>{x.status === "reserved" ? "Chci být první v pořadí" : "Mám zájem o prohlídku"}</h3>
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
                defaultMessage={x.status === "reserved" ? `Dobrý den, nemovitost č. ${x.number} je rezervovaná. Pokud by se uvolnila, mám zájem.` : `Dobrý den, mám zájem o nemovitost č. ${x.number}. Prosím o více informací.`}
                submitLabel="Odeslat poptávku"
                offerSimilar={x.status === "reserved"}
              />
            </div>
          ) : (
            <div className="broker">
              <div className="name">Chcete prodat podobnou nemovitost?</div>
              <a className="row tnum" href={`tel:${x.broker_phone.replace(/\s/g, "")}`}>
                <IconPhone /> {x.broker_phone}
              </a>
              <a className="row" href={`mailto:${x.broker_email}`}>
                <IconMail /> {x.broker_email}
              </a>
            </div>
          )}
        </aside>
      </div>

      {!sold ? (
        <div className="mobile-cta">
          <a className="btn btn-line" href={`tel:${x.broker_phone.replace(/\s/g, "")}`}>
            <IconPhone /> Zavolat
          </a>
          <a className="btn btn-gold" href="#poptavka">
            {x.status === "reserved" ? "Chci být první" : "Mám zájem"}
          </a>
        </div>
      ) : null}

      {similar.length ? (
        <section className="section-tight" aria-labelledby="podobne" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="section-head">
              <h2 id="podobne">Další nabídky {x.country === "EG" ? "v Egyptě" : "v Česku"}</h2>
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
