import type { Metadata } from "next";
import Link from "next/link";
import { findListings, type Listing } from "@/lib/listings";
import { mapSpot } from "@/lib/geocode";
import { DealsMap, type DealPin } from "@/components/DealsMap";
import { IconPin } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Realizováno", description: "Nemovitosti, které jsme prodali nebo pronajali, na jedné mapě." };

/** The names of finished deals go without the floor area: "Prodej bytu 2+1, 50 m², Náchod" → "Prodej bytu 2+1, Náchod". */
const AREA = /(?:,?\s*(?:pozemek|plocha|o výměře|[–-])|,)?\s*(?<![\d+.,])\d{1,3}(?:[ .\u00a0]?\d{3})*(?:,\d+)?\s*m[²2](?![\p{L}\d])/giu;
const withoutArea = (t: string) => t.replace(AREA, "").replace(/\s{2,}/g, " ").trim();

const LOOKUP_BUDGET_MS = 5000; // a new town is looked up once and cached; the page never waits longer than this

async function pins(done: Listing[]): Promise<DealPin[]> {
  const out: DealPin[] = [];
  const start = Date.now();
  for (const l of done) {
    if (!l.lat && Date.now() - start > LOOKUP_BUDGET_MS) continue; // the rest appears on the next view
    const s = await mapSpot({ ...l, street: null }); // the place is enough, a client's address stays private
    if (!s) continue;
    // about 100 m of blur for the same reason
    out.push({ id: l.id, lat: Number(s.lat.toFixed(3)), lng: Number(s.lng.toFixed(3)), title: withoutArea(l.title), rent: l.offer === "rent", img: l.images[0]?.url ?? null });
  }
  return out;
}

export default async function Realizovano() {
  const done = findListings({ statuses: ["sold"] });
  const spots = await pins(done);
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Realizované obchody</h1>
        <p className="lede">Nemovitosti, které už mají nové majitele nebo nájemníky.</p>
      </header>
      <div className="cards">
        {done.map((l, i) => (
          <article key={l.id} className="card card-done">
            <div className="card-media">
              {l.images[0] ? (
                <img src={l.images[0].url} alt={withoutArea(l.title)} loading={i < 4 ? "eager" : "lazy"} decoding="async" />
              ) : (
                <img className="card-logo" src="/brand/logo-lumax.png" alt="" loading="lazy" />
              )}
              <span className="chip">{l.offer === "rent" ? "Pronajato" : "Prodáno"}</span>
            </div>
            <div className="card-body">
              <h2 className="card-title">{withoutArea(l.title)}</h2>
              <div className="card-meta">
                <span className="meta">
                  <IconPin />
                  <span>{l.city}</span>
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
      <div className="cta-row">
        <Link href="/chci-prodat" className="btn btn-gold">
          Chci prodat také
        </Link>
      </div>
      {spots.length ? (
        <section className="section" aria-labelledby="mapa-obchodu">
          <div className="section-head">
            <h2 id="mapa-obchodu">Kde jsme prodali a pronajali</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <DealsMap pins={spots} />
        </section>
      ) : null}
    </div>
  );
}
