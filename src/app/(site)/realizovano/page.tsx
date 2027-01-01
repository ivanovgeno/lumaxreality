import type { Metadata } from "next";
import { Rich } from "@/components/Rich";
import { t } from "@/lib/texts";
import { photoMark, previewOf } from "@/lib/preview";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { findListings, type Listing } from "@/lib/listings";
import { mapSpot } from "@/lib/geocode";
import { DealsMap, type DealPin } from "@/components/DealsMap";
import { IconPin } from "@/components/icons";

export const dynamic = "force-dynamic";
/** The picture is made of current photos, so its address follows them. */
export const generateMetadata = (): Metadata =>
  pageMeta({
    path: "/realizovano",
    preview: "realizovano",
    version: photoMark(previewOf(["realizovano"])!.photos),
    title: "Prodané a pronajaté nemovitosti",
    description: "Nemovitosti, které LUMAX Reality prodala nebo pronajala, na jedné mapě a s fotkami.",
  });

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

/** Several deals in one building share its photo, so they share one card as well. */
function byBuilding(done: Listing[]): Listing[][] {
  const groups = new Map<string, Listing[]>();
  for (const l of done) {
    const file = l.images[0]?.url.split("/").pop();
    const key = file ? `${l.city}/${file}` : `#${l.id}`;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  return [...groups.values()];
}

const isRent = (l: Listing) => l.offer === "rent";

function chipText(group: Listing[]): string {
  const rent = group.filter(isRent).length;
  const part = (n: number, word: string) => (n ? `${group.length > 1 ? `${n}× ` : ""}${word}` : "");
  return [part(group.length - rent, "Prodáno"), part(rent, "Pronajato")].filter(Boolean).join(", ");
}

export default async function Realizovano() {
  const done = findListings({ statuses: ["sold"] });
  const spots = await pins(done);
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>{t("done.h")}</h1>
        <p className="lede">
          <Rich k="done.p" />
        </p>
      </header>
      {spots.length ? <DealsMap pins={spots} /> : null}
      <div className="cards">
        {byBuilding(done).map((group, i) => {
          const l = group[0];
          const titles = [...new Set(group.map((x) => withoutArea(x.title)))];
          return (
            <article key={l.id} className="card card-done">
              <div className="card-media">
                {l.images[0] ? (
                  <img src={l.images[0].url} alt={titles[0]} loading={i < 4 ? "eager" : "lazy"} decoding="async" />
                ) : (
                  <img className="card-logo" src="/brand/logo-lumax.png" alt="" loading="lazy" />
                )}
                <span className="chip tnum">{chipText(group)}</span>
              </div>
              <div className="card-body">
                <h2 className="card-title">{titles[0]}</h2>
                {titles.slice(1).map((t) => (
                  <p key={t} className="card-also">
                    {t}
                  </p>
                ))}
                <div className="card-meta">
                  <span className="meta">
                    <IconPin />
                    <span>{l.city}</span>
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <div className="cta-row">
        <Link href="/chci-prodat" className="btn btn-gold">
          Chci prodat také
        </Link>
      </div>
    </div>
  );
}
