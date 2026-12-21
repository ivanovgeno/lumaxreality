import type { Metadata } from "next";
import Link from "next/link";
import { LeadForm } from "@/components/LeadForm";
import { MapFrame } from "@/components/LocationMap";
import { ReviewsSection } from "@/components/Proof";
import { publicBrokers, type User } from "@/lib/users";
import { CONTACT } from "@/components/site";
import { IconExternal, IconMail, IconPhone, IconPin } from "@/components/icons";

function Socials({ b }: { b: User }) {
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
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kontakt", description: "LUMAX Reality, Na Zavadilce 795, Jaroměř. +420 733 509 348." };

const MAPY = "https://mapy.cz/zakladni?q=Na%20Zavadilce%20795%2C%20Jarom%C4%9B%C5%99";
const ROUTE = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`LUMAX Reality, ${CONTACT.street}, ${CONTACT.city}`)}`;

export default function Kontakt() {
  const team = publicBrokers();
  return (
    <>
    <div className="wrap">
      <header className="page-head">
        <nav className="crumbs" aria-label="Drobečková navigace">
          <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Kontakt</span>
        </nav>
        <h1>Kontakt</h1>
        <p className="lede">Zavolejte, napište, nebo se zastavte v Jaroměři. Po domluvě přijedeme i k vám.</p>
      </header>
      <div className="two-col section" style={{ paddingTop: "var(--s-5)" }}>
        <div>
          <div className="broker">
            <div className="name">{CONTACT.person}</div>
            <div className="role">{CONTACT.role}</div>
            <a className="row tnum" href={CONTACT.phoneHref}>
              <IconPhone /> {CONTACT.phone}
            </a>
            <a className="row" href={`mailto:${CONTACT.email}`}>
              <IconMail /> {CONTACT.email}
            </a>
            <a
              className="row"
              href={MAPY}
              rel="noopener"
              target="_blank"
            >
              <IconPin /> {CONTACT.street}, {CONTACT.city}
            </a>
            <address>
              {CONTACT.company}
              <br />
              IČO {CONTACT.ico}
            </address>
          </div>
        </div>
        <div className="form-card">
          <h3>Napište nám</h3>
          <p>Hledáte nemovitost, chcete prodat, nebo se jen zeptat? Stačí pár řádků.</p>
          <LeadForm kind="contact" />
        </div>
      </div>
      <section className="section" aria-labelledby="kde" id="mapa" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <h2 id="kde">Kde nás najdete</h2>
          <span className="rule" aria-hidden="true" />
        </div>
        <div className="office-map">
          <MapFrame close spot={CONTACT.spot} place={`${CONTACT.street}, ${CONTACT.city}`} />
          <div className="loc-note">
            <span>
              {CONTACT.street}, {CONTACT.city}
            </span>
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
      </section>
      {team.length ? (
        <section className="section" aria-labelledby="tym" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <h2 id="tym">Náš tým</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ul className="team" data-solo={team.length === 1 ? "true" : undefined}>
            {team.map((b) => (
              <li key={b.id}>
                {b.photo_url ? <img src={b.photo_url} alt={b.name} loading="lazy" /> : <span className="team-ph" aria-hidden="true">{b.name.slice(0, 1)}</span>}
                <strong>{b.name}</strong>
                <span>{b.title}</span>
                <a className="tnum" href={`tel:${b.phone.replace(/\s/g, "")}`}>{b.phone}</a>
                <a href={`mailto:${b.email}`}>{b.email}</a>
                {b.region ? <span className="team-meta">{b.region}</span> : null}
                {b.languages ? <span className="team-meta">Mluví: {b.languages}</span> : null}
                {b.bio ? <p className="team-bio">{b.bio}</p> : null}
                <Socials b={b} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
    <ReviewsSection />
    </>
  );
}
