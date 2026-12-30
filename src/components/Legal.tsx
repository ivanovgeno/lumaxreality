import Link from "next/link";
import { CONTACT } from "./site";

export const LEGAL_FROM = "1. 1. 2027";
/** Company register entry of the office, as the public register states it. */
export const REGISTER = "zapsaná v obchodním rejstříku u Krajského soudu v Hradci Králové, oddíl C, vložka 56697";

const PAGES = [
  ["/obchodni-podminky", "Obchodní podmínky"],
  ["/pouceni-spotrebitele", "Poučení spotřebitele"],
  ["/ochrana-osobnich-udaju", "Ochrana osobních údajů"],
  ["/zasady-cookies", "Cookies"],
  ["/oznamovaci-system", "Oznamovací systém"],
] as const;

export function Legal({ path, title, children }: { path: (typeof PAGES)[number][0]; title: string; children: React.ReactNode }) {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>{title}</h1>
        <p className="legal-from tnum">Účinné od {LEGAL_FROM}</p>
      </header>
      <div className="legal-grid section" style={{ paddingTop: 0 }}>
        <nav className="legal-nav" aria-label="Právní dokumenty">
          {PAGES.map(([href, label]) => (
            <Link key={href} href={href} aria-current={href === path ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="prose legal">{children}</div>
      </div>
    </div>
  );
}

export function Company() {
  return (
    <>
      {CONTACT.company}, se sídlem {CONTACT.street}, {CONTACT.city}, IČO {CONTACT.ico}, {REGISTER}
    </>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>;
export const Phone = () => (
  <a className="tnum" href={CONTACT.phoneHref}>
    {CONTACT.phone}
  </a>
);

/** Out-of-court consumer disputes: address per the public register and coi.gov.cz, checked 12/2026. */
export function Disputes() {
  return (
    <p>
      Spotřebitelský spor lze řešit i mimosoudně. Příslušným orgánem je Česká obchodní inspekce, Gorazdova 1969/24, 120 00 Praha 2, IČO
      00020869, internetová adresa{" "}
      <a href="https://adr.coi.cz/cs" target="_blank" rel="noopener">
        adr.coi.cz
      </a>
      . Návrh můžete podat nejpozději do jednoho roku ode dne, kdy jste svůj nárok u nás uplatnili poprvé.
    </p>
  );
}
