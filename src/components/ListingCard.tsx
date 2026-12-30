import Link from "next/link";
import type { Listing } from "@/lib/listings";
import { formatPrice, mainArea, priceGuide, shortPlace } from "@/lib/format";
import { eurRate } from "@/lib/rates";
import { COUNTRIES, OFFERS } from "@/lib/codebook";
import { IconArea, IconCube, IconPin, IconPlay } from "./icons";

/** showCountry: off where the whole list is one country (the Egypt page, a country tab, similar listings) */
export async function ListingCard({ l, priority = false, showCountry = true }: { l: Listing; priority?: boolean; showCountry?: boolean }) {
  const img = l.images[0];
  const guide = priceGuide(l, l.currency === "EUR" || l.country === "EG" ? await eurRate() : null, true);
  const area = mainArea(l);
  const body = (
    <>
      <div className="card-media">
        {img ? (
          <img
            src={img.url}
            alt={img.alt ?? l.title}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
          />
        ) : null}
        {showCountry ? <span className="chip">{l.country === "CZ" ? "Česko" : COUNTRIES[l.country]}</span> : null}
        {l.country === "EG" && l.cz_seller ? (
          <span className={showCountry ? "chip chip-cz" : "chip chip-cz chip-top"} title="Přímo od českého prodávajícího">
            Český majitel
          </span>
        ) : null}
        {l.status === "reserved" ? (
          <span className="reserved-band">Rezervováno</span>
        ) : null}
        {l.offer === "rent" ? (
          <span className="chip chip-right">{OFFERS.rent}</span>
        ) : null}
        {l.video_file || l.video_url || l.tour_url ? (
          <span className="card-has" data-below={l.offer === "rent" ? "true" : undefined}>
            {l.video_file || l.video_url ? (
              <span>
                <IconPlay /> Video
              </span>
            ) : null}
            {l.tour_url ? (
              <span>
                <IconCube /> <span>3D<span className="long"> prohlídka</span></span>
              </span>
            ) : null}
          </span>
        ) : null}
        <span className="card-price tnum">
          {formatPrice(l)}
          {guide ? (
            <small className="card-czk">
              {guide.approx ? `${guide.approx} · ` : ""}
              {guide.pay.toLowerCase()}
            </small>
          ) : null}
        </span>
      </div>
      <div className="card-body">
        <h3 className="card-title">{l.title}</h3>
        <div className="card-meta">
          <span className="meta">
            <IconPin />
            <span>{shortPlace(l)}</span>
          </span>
          {area ? (
            <span className="meta tnum">
              <IconArea />
              <span>{area}</span>
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
  // a reserved listing stays visible, but does not open
  return l.status === "reserved" ? (
    <article className="card" data-reserved="true">
      {body}
    </article>
  ) : (
    <Link href={`/nemovitost/${l.slug}`} className="card">
      {body}
    </Link>
  );
}
