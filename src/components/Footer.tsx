import Link from "next/link";
import { CLAIM } from "./site";
import { office } from "@/lib/office";
import { CookieSettings } from "./Measure";
import { IconFacebook, IconInstagram, IconTiktok } from "./icons";

export function Footer({ cookies = false }: { cookies?: boolean }) {
  const contact = office();
  const social = [
    { href: contact.facebook, label: "Facebook", Icon: IconFacebook },
    { href: contact.instagram, label: "Instagram", Icon: IconInstagram },
    { href: contact.tiktok, label: "TikTok", Icon: IconTiktok },
  ].filter((s) => s.href);
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} />
            <p>{CLAIM}. Prodej a pronájem nemovitostí ve Východních Čechách a v Egyptě.</p>
            {social.length ? (
              <ul className="social" aria-label="Sociální sítě">
                {social.map(({ href, label, Icon }) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`LUMAX Reality na ${label === "TikTok" ? "TikToku" : label === "Instagram" ? "Instagramu" : "Facebooku"}`}>
                      <Icon />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div>
            <h3>Nabídka</h3>
            <ul>
              <li><Link href="/cesko">Nemovitosti v České republice</Link></li>
              <li><Link href="/egypt">Nemovitosti v Egyptě</Link></li>
              <li><Link href="/nabidka?offer=rent">Pronájmy</Link></li>
              <li><Link href="/realizovano">Realizované obchody</Link></li>
            </ul>
          </div>
          <div>
            <h3>Pro majitele</h3>
            <ul>
              <li><Link href="/chci-prodat">Chci prodat nemovitost</Link></li>
              <li><Link href="/chci-prodat#odhad">Odhad ceny zdarma</Link></li>
              <li><Link href="/jak-prodavame">Jak prodáváme</Link></li>
              <li><Link href="/sluzby">Služby a marketing</Link></li>
              <li><a href={contact.blog} rel="noopener">Realitní zpravodaj</a></li>
            </ul>
          </div>
          <div>
            <h3>Kontakt</h3>
            <ul>
              <li><Link href="/o-nas">O nás a náš tým</Link></li>
              <li><a className="tnum" href={contact.phoneHref}>{contact.phone}</a></li>
              <li><a href={`mailto:${contact.email}`}>{contact.email}</a></li>
              <li>{contact.address}</li>
            </ul>
          </div>
        </div>
        <div className="footer-legal">
          <span>© {new Date().getFullYear()} {contact.company} · IČO {contact.ico}</span>
          <nav aria-label="Právní informace">
            <Link href="/ochrana-osobnich-udaju">Ochrana osobních údajů</Link>
            <Link href="/zasady-cookies">Cookies</Link>
            {cookies ? <CookieSettings /> : null}
            <Link href="/obchodni-podminky">Obchodní podmínky</Link>
            <Link href="/pouceni-spotrebitele">Poučení spotřebitele</Link>
            <Link href="/oznamovaci-system">Oznamovací systém</Link>
            <Link href="/admin">Administrace</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
