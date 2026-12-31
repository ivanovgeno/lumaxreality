import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { getContent } from "@/lib/content";
import { getListing } from "@/lib/listings";
import { VISIBLE_STATUSES } from "@/lib/codebook";
import { place } from "@/lib/format";
import { SELL_STEPS } from "@/components/sell-steps";
import { ReelsSection, ReviewsSection, Stats } from "@/components/Proof";
import { office } from "@/lib/office";
import { IconArrow, IconCheck, IconPhone } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMeta({
  path: "/jak-prodavame",
  preview: "jak-prodavame",
  title: "Jak prodáváme nemovitosti",
  description: "Jak LUMAX Reality připravuje, natáčí a prodává nemovitosti: postup krok za krokem, vlastní fotky, video i záběry z dronu a ukázky hotových prezentací.",
});

const CRAFT = [
  ["Fotografie", "Upravené fotky v denním světle, interiér i okolí."],
  ["Video a reels", "Prohlídka na videu a krátká videa pro Instagram, Facebook a TikTok."],
  ["Dron", "Letecké záběry domu, pozemku a okolí."],
  ["Home staging", "Úpravy interiéru, aby nemovitost zaujala na fotkách i naživo."],
  ["Půdorysy a 3D prohlídka", "Zájemce ví, co ho čeká, ještě než přijede."],
  ["Portály a kampaně", "Sreality, iDNES Reality a další portály plus placená reklama na sociálních sítích."],
];

export default function JakProdavame() {
  const contact = office();
  const c = getContent("case");
  const listing = c.listing_id ? getListing(c.listing_id) : null;
  const ref = listing && VISIBLE_STATUSES.includes(listing.status) ? listing : null;
  const after = ref ? ref.images.slice(0, Math.max(1, Math.min(3, c.before.length || 3))) : [];
  const hasCase = !!(c.title && (c.story || c.before.length || ref));

  return (
    <>
      <section className="page-hero page-hero-short">
        <img src="/photos/jak-prodavame.webp" alt="" />
        <div className="wrap">
          <h1>Jak prodáváme nemovitosti</h1>
          <p className="lede">
            Prodej nestojí na inzerátu, ale na přípravě. Nemovitost připravíme, nafotíme a natočíme vlastním týmem a ukážeme ji
            lidem, kteří ji opravdu hledají.
          </p>
        </div>
      </section>

      <div className="wrap">
        <Stats className="stats-band" />
      </div>

      {hasCase ? (
        <section className="section-tight case" aria-labelledby="pribeh">
          <div className="wrap">
            <div className="section-head">
              <h2 id="pribeh">{c.title}</h2>
              <span className="rule" aria-hidden="true" />
              {ref ? (
                <Link href={ref.status === "active" ? `/nemovitost/${ref.slug}` : "/realizovano"} className="link-arrow">
                  {ref.status === "active" ? "Zobrazit nemovitost" : "Realizované obchody"} <IconArrow />
                </Link>
              ) : null}
            </div>
            {ref ? <p className="case-where">{place(ref)}</p> : null}
            {c.before.length && after.length ? (
              <div className="case-compare">
                <figure>
                  <figcaption>Před přípravou</figcaption>
                  <div className="case-photos">
                    {c.before.slice(0, 3).map((u) => (
                      <img key={u} src={u} alt="" loading="lazy" />
                    ))}
                  </div>
                </figure>
                <figure>
                  <figcaption>V inzerátu</figcaption>
                  <div className="case-photos">
                    {after.map((i) => (
                      <img key={i.id} src={i.url} alt={i.alt ?? ""} loading="lazy" />
                    ))}
                  </div>
                </figure>
              </div>
            ) : ref && ref.images.length ? (
              <div className="case-photos case-photos-wide">
                {ref.images.slice(0, 3).map((i) => (
                  <img key={i.id} src={i.url} alt={i.alt ?? ""} loading="lazy" />
                ))}
              </div>
            ) : null}
            <div className="case-body">
              <div className="prose">
                {c.story
                  .split(/\n{2,}|\n/)
                  .filter(Boolean)
                  .map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
              </div>
              {c.facts.filter((f) => f.value && f.label).length ? (
                <dl className="stats tnum case-facts">
                  {c.facts
                    .filter((f) => f.value && f.label)
                    .map((f) => (
                      <div key={f.label}>
                        <dt>{f.label}</dt>
                        <dd>{f.value}</dd>
                      </div>
                    ))}
                </dl>
              ) : null}
            </div>
            {c.quote ? (
              <blockquote className="case-quote">
                <p>{c.quote}</p>
                {c.quote_author ? <footer>{c.quote_author}</footer> : null}
              </blockquote>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="section-tight" aria-labelledby="postup">
        <div className="wrap">
          <div className="section-head">
            <h2 id="postup">Postup krok za krokem</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ol className="steps">
            {SELL_STEPS.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section-tight" aria-labelledby="prezentace">
        <div className="wrap">
          <div className="section-head">
            <h2 id="prezentace">Co dostane každá nemovitost</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ul className="craft">
            {CRAFT.map(([h, p]) => (
              <li key={h}>
                <IconCheck />
                <div>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ReelsSection id="ukazky" more={false} />
      <ReviewsSection />

      <section className="band" aria-labelledby="zacit">
        <div className="wrap sell">
          <div>
            <h2 id="zacit">
              Prodáváte? <em>Začněme odhadem ceny.</em>
            </h2>
            <p className="lede">Přijedeme, nemovitost projdeme a navrhneme cenu i postup prodeje. Zdarma a nezávazně.</p>
            <div className="actions">
              <Link href="/chci-prodat#odhad" className="btn btn-gold">
                Odhad ceny zdarma
              </Link>
              <a href={contact.phoneHref} className="btn btn-line tnum">
                <IconPhone /> {contact.phone}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
