import type { Metadata } from "next";
import { photoMark, previewOf } from "@/lib/preview";
import { pageMeta } from "@/lib/seo";
import { MapFrame } from "@/components/LocationMap";
import { ReviewsSection, Stats } from "@/components/Proof";
import { getContent } from "@/lib/content";
import { WriteTo } from "@/components/WriteTo";
import { team, type Member } from "@/lib/team";
import { CONTACT } from "@/components/site";
import { IconExternal, IconMail, IconPhone } from "@/components/icons";

export const dynamic = "force-dynamic";
/** The picture is made of current photos, so its address follows them. */
export const generateMetadata = (): Metadata =>
  pageMeta({
    path: "/o-nas",
    preview: "o-nas",
    version: photoMark(previewOf(["o-nas"])!.photos),
    title: "O nás: realitní kancelář z Jaroměře",
    description: "LUMAX Reality je realitní kancelář z Jaroměře. Poznejte náš tým, podívejte se, kde nás najdete, a přečtěte si, co o nás říkají klienti.",
  });

const MAPY = "https://mapy.cz/zakladni?q=Na%20Zavadilce%20795%2C%20Jarom%C4%9B%C5%99";
const ROUTE = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`LUMAX Reality, ${CONTACT.street}, ${CONTACT.city}`)}`;

function Socials({ b }: { b: Member }) {
  const links = [
    b.whatsapp ? { href: `https://wa.me/${b.whatsapp.replace(/[^\d]/g, "")}`, label: "WhatsApp" } : null,
    b.instagram ? { href: b.instagram, label: "Instagram" } : null,
    b.facebook ? { href: b.facebook, label: "Facebook" } : null,
    b.linkedin ? { href: b.linkedin, label: "LinkedIn" } : null,
  ].filter((l): l is { href: string; label: string } => !!l);
  if (!links.length) return null;
  return (
    <span className="team-social">
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">
          {l.label}
        </a>
      ))}
    </span>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

export default function ONas() {
  const people = team();
  const photo = getContent("team").url;
  return (
    <>
      <section className="page-hero">
        {/* the team photo from Administrace → Web takes over once it is uploaded */}
        <img src={photo ?? "/photos/bazen-zapad.webp"} alt={photo ? "Tým LUMAX Reality" : "Střešní terasa s bazénem v Egyptě při západu slunce"} className={photo ? undefined : "hero-right"} fetchPriority="high" />
        <div className="wrap">
          <h1>O nás</h1>
          <p className="lede">
            Jsme LUMAX Reality, realitní kancelář z Jaroměře, která působí především v Královéhradeckém kraji a v Egyptě u Rudého
            moře. Náš tým tvoří makléři, kteří spojují znalost místního prostředí, zkušenosti z trhu a osobní přístup ke každému
            klientovi.
          </p>
        </div>
      </section>

      <div className="wrap about-more">
        <div className="prose">
          <p>
            Dáváme přednost kvalitě před kvantitou. Každé nemovitosti věnujeme maximální péči a individuální prezentaci, aby mezi
            ostatními nabídkami vynikla. Klient u nás dostane <strong>kompletní realitní servis od A do Z</strong>, od první schůzky a
            stanovení ceny přes podpis smluv až po předání nemovitosti.
          </p>
        </div>
        <Stats className="stats-band" />
      </div>

      <section className="section-tight" aria-labelledby="tym">
        <div className="wrap">
          <div className="section-head">
            <h2 id="tym">Náš tým</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ul className="team">
            {people.map((b) => (
              <li key={b.key}>
                {b.photo_url ? (
                  <img src={b.photo_url} alt={b.name} loading="lazy" />
                ) : (
                  <span className="team-ph" aria-hidden="true">
                    {initials(b.name)}
                  </span>
                )}
                <strong>{b.name}</strong>
                <span>{b.title}</span>
                {b.phone ? (
                  <a className="tnum" href={`tel:${b.phone.replace(/\s/g, "")}`}>
                    {b.phone}
                  </a>
                ) : null}
                {b.email ? <a href={`mailto:${b.email}`}>{b.email}</a> : null}
                {b.region ? <span className="team-meta">{b.region}</span> : null}
                {b.languages ? <span className="team-meta">Mluví: {b.languages}</span> : null}
                {b.bio ? <p className="team-bio">{b.bio}</p> : null}
                <Socials b={b} />
                {b.email ? (
                  <div className="team-write">
                    <WriteTo to={b.key} name={b.name} title={b.title} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section-tight" id="kontakt" aria-labelledby="kde">
        <div className="wrap">
          <div className="section-head">
            <h2 id="kde">Kde nás najdete</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <div className="office">
            <div className="office-info">
              <strong>{CONTACT.company}</strong>
              <p>
                {CONTACT.street}
                <br />
                {CONTACT.city}
                <br />
                IČO {CONTACT.ico}
              </p>
              <a className="tnum" href={CONTACT.phoneHref}>
                <IconPhone /> {CONTACT.phone}
              </a>
              <a href={`mailto:${CONTACT.email}`}>
                <IconMail /> {CONTACT.email}
              </a>
              <WriteTo name="Napište kanceláři" label="Napsat kanceláři" className="btn btn-gold" />
            </div>
            <div className="office-map">
              <MapFrame close spot={CONTACT.spot} place={`${CONTACT.street}, ${CONTACT.city}`} />
              <div className="loc-note">
                <span>Po domluvě přijedeme i k vám.</span>
                <span className="office-links">
                  <a href={MAPY} target="_blank" rel="noopener">
                    Otevřít na Mapy.cz <IconExternal />
                  </a>
                  <a href={ROUTE} target="_blank" rel="noopener">
                    Naplánovat trasu <IconExternal />
                  </a>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ReviewsSection />
    </>
  );
}
