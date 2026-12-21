import Link from "next/link";
import { cities, countListings, findListings } from "@/lib/listings";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { SearchBar } from "@/components/SearchBar";
import { CONTACT } from "@/components/site";
import { IconArrow, IconCheck, IconMail, IconPhone, IconPin } from "@/components/icons";

export const dynamic = "force-dynamic";

const SERVICES = [
  "Profesionální fotografie a video",
  "Letecké záběry dronem",
  "Home staging",
  "Půdorysy a virtuální prohlídka",
  "Kampaň na sociálních sítích",
  "Inzerce na všech hlavních portálech",
  "Právní servis ověřených advokátů",
  "Financování s hypotečními poradci",
];

export default function Home() {
  const cz = countListings({ country: "CZ" });
  const eg = countListings({ country: "EG" });
  // Both markets in every row: two Czech, two Egyptian, newest first.
  const czNew = findListings({ country: "CZ", limit: 4 });
  const egNew = findListings({ country: "EG", limit: 4 });
  const newest = [czNew.slice(0, 2), egNew.slice(0, 2), czNew.slice(2, 4), egNew.slice(2, 4)].flat();
  const czPlaces = cities("CZ");
  const egPlaces = cities("EG");

  return (
    <>
      <section className="hero" aria-label="Dva trhy, jedna kancelář">
        <Link href="/nabidka?country=CZ" className="market market-cz">
          <img src="/photos/hero-cz.webp" alt="Rodinný dům v Turnově při západu slunce" fetchPriority="high" />
          <span className="market-label">
            <IconPin />
            Česko <span className="count tnum">{cz} {pluralOffers(cz)}</span>
          </span>
        </Link>
        <Link href="/egypt" className="market market-eg">
          <img src="/photos/hero-eg.webp" alt="Vila s osvětleným bazénem v Sahl Hasheesh večer" fetchPriority="high" />
          <span className="market-label">
            <IconPin />
            Egypt <span className="count tnum">{eg} {pluralOffers(eg)}</span>
          </span>
        </Link>
        <div className="hero-center">
          <h1>
            Reality <em>bez stresu.</em>
          </h1>
          <SearchBar czPlaces={czPlaces} egPlaces={egPlaces} id="hero" />
        </div>
      </section>

      <section className="section-tight" aria-labelledby="nejnovejsi">
        <div className="wrap">
          <div className="section-head">
            <h2 id="nejnovejsi">Nejnovější nabídky</h2>
            <span className="rule" aria-hidden="true" />
            <Link href="/nabidka" className="link-arrow">
              Zobrazit všechny nabídky <IconArrow />
            </Link>
          </div>
          <div className="cards">
            {newest.map((l, i) => (
              <ListingCard key={l.id} l={l} priority={i < 4} />
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight" aria-labelledby="trhy">
        <div className="wrap">
          <div className="section-head">
            <h2 id="trhy">Kde prodáváme</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <div className="split">
            <Link href="/nabidka?country=CZ" className="split-tile">
              <img src="/photos/cesko.webp" alt="" loading="lazy" />
              <h3>Východní Čechy</h3>
              <p>
                Jaroměř, Dvůr Králové nad Labem, Hradec Králové, Náchod, Trutnov a okolí. Rodinné domy, byty, pozemky i
                komerční prostory, které osobně známe.
              </p>
              <div className="facts tnum">
                <span>{cz} {pluralOffers(cz)}</span>
                <span>Ceny v Kč</span>
              </div>
              <span className="link-arrow">
                Nabídka v Česku <IconArrow />
              </span>
            </Link>
            <Link href="/egypt" className="split-tile">
              <img src="/photos/egypt.webp" alt="" loading="lazy" />
              <h3>Egypt, Rudé moře</h3>
              <p>
                Hurghada, Sahl Hasheesh a El Gouna. Apartmány a vily u moře s celým procesem koupe vysvětleným česky, od
                výběru po převod.
              </p>
              <div className="facts tnum">
                <span>{eg} {pluralOffers(eg)}</span>
                <span>Ceny v €</span>
              </div>
              <span className="link-arrow">
                Nabídka v Egyptě <IconArrow />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="prodat">
        <div className="wrap sell">
          <div>
            <h2 id="prodat">
              Prodáváte? <em>Postaráme se o všechno.</em>
            </h2>
            <p className="lede">
              Od prvního setkání po předání klíčů. Nemovitost připravíme, nafotíme a natočíme vlastním týmem, naceníme ji
              podle skutečného trhu a vedeme celý obchod až k podpisu.
            </p>
            <div className="actions">
              <Link href="/chci-prodat" className="btn btn-gold">
                Chci prodat nemovitost
              </Link>
              <Link href="/chci-prodat#odhad" className="btn btn-line">
                Odhad ceny zdarma
              </Link>
            </div>
          </div>
          <ul className="service-list">
            {SERVICES.map((s) => (
              <li key={s}>
                <IconCheck />
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="o-nas">
        <div className="wrap about">
          <div>
            <h2 id="o-nas">Regionální kancelář s vlastním marketingovým týmem</h2>
            <div className="prose">
              <p>
                LUMAX Reality sídlí v Jaroměři a prodává nemovitosti v celém Královéhradeckém kraji. Fotografie, video,
                záběry z dronu i kampaně na sociálních sítích děláme sami, takže každá nemovitost dostane stejnou péči, ať
                stojí milion, nebo patnáct.
              </p>
              <p>
                Druhým trhem je pro nás <strong>Egypt</strong>. Klientům, kteří chtějí apartmán nebo vilu u Rudého moře,
                ukážeme nemovitosti osobně i na videu, vysvětlíme celý postup koupě a zajistíme právní kontrolu.
              </p>
            </div>
            <div className="areas" aria-label="Lokality">
              {["Jaroměř", "Dvůr Králové n. L.", "Hradec Králové", "Náchod", "Trutnov", "Hurghada", "Sahl Hasheesh", "El Gouna"].map(
                (a) => (
                  <span key={a}>{a}</span>
                ),
              )}
            </div>
          </div>
          <aside className="broker" aria-label="Kontakt na makléře">
            <div className="name">{CONTACT.person}</div>
            <div className="role">{CONTACT.role}</div>
            <a className="row tnum" href={CONTACT.phoneHref}>
              <IconPhone /> {CONTACT.phone}
            </a>
            <a className="row" href={`mailto:${CONTACT.email}`}>
              <IconMail /> {CONTACT.email}
            </a>
            <address>
              {CONTACT.company}
              <br />
              {CONTACT.street}, {CONTACT.city}
            </address>
          </aside>
        </div>
      </section>
    </>
  );
}
