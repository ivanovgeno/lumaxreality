import Link from "next/link";
import { CONTACT } from "./site";

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <img src="/brand/logo-wordmark.png" alt="LUMAX Reality" width={792} height={272} />
            <p>Reality bez stresu. Prodej a pronájem nemovitostí ve Východních Čechách a v Egyptě.</p>
          </div>
          <div>
            <h3>Nabídka</h3>
            <ul>
              <li><Link href="/nabidka?country=CZ">Nemovitosti v Česku</Link></li>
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
              <li><Link href="/sluzby">Služby a marketing</Link></li>
              <li><a href={CONTACT.blog} rel="noopener">Realitní zpravodaj</a></li>
            </ul>
          </div>
          <div>
            <h3>Kontakt</h3>
            <ul>
              <li><a className="tnum" href={CONTACT.phoneHref}>{CONTACT.phone}</a></li>
              <li><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
              <li>{CONTACT.street}, {CONTACT.city}</li>
              <li><a href={CONTACT.instagram} rel="noopener">Instagram</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-legal">
          <span>© {new Date().getFullYear()} {CONTACT.company} · IČO {CONTACT.ico}</span>
          <nav aria-label="Právní informace">
            <Link href="/ochrana-osobnich-udaju">Ochrana osobních údajů</Link>
            <Link href="/admin">Administrace</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
