import Link from "next/link";
import { cities, countListings, findListings } from "@/lib/listings";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { SearchBar } from "@/components/SearchBar";
import { CONTACT } from "@/components/site";
import { IconArrow, IconCheck, IconMail, IconPhone, IconPin } from "@/components/icons";
import { ReelsSection, ReviewsSection, Stats } from "@/components/Proof";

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
            Reality <em>bez stresu</em>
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
            <Link href="/jak-prodavame" className="link-arrow sell-more">
              Jak prodáváme <IconArrow />
            </Link>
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

      <ReelsSection />

      <section className="section about-x" aria-labelledby="o-nas">
        <div className="wrap">
          {/* whole-team photo goes here; until it exists the frame shows the logo */}
          <figure className="team-photo" data-empty="true">
            <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} loading="lazy" />
            <figcaption>Tým LUMAX Reality</figcaption>
          </figure>

          <div className="about-intro">
            <div>
              <p className="eyebrow">O nás</p>
              <h2 id="o-nas">Vaše nemovitost v profesionálních rukou</h2>
            </div>
            <div className="prose">
              <p className="lead">
                Jsme LUMAX Reality, realitní kancelář z Jaroměře, která působí především v Královéhradeckém kraji. Náš tým tvoří
                makléři, kteří spojují znalost místního prostředí, zkušenosti z trhu a osobní přístup ke každému klientovi.
              </p>
              <p>
                Dáváme přednost kvalitě před kvantitou. Každé nemovitosti věnujeme maximální péči a individuální prezentaci, aby mezi
                ostatními nabídkami vynikla. Klient u nás dostane <strong>kompletní realitní servis od A do Z</strong>, od první
                schůzky a stanovení ceny přes podpis smluv až po předání nemovitosti.
              </p>
            </div>
          </div>

          <Stats className="stats-band" />

          <ul className="pillars">
            <li>
              <span className="pillar-n tnum">01</span>
              <h3>Znalost regionu</h3>
              <p>
                Trh dobře známe hlavně v okolí Jaroměře, Dvora Králové nad Labem, Hradce Králové, Náchoda a Trutnova. Umíme proto
                odhadnout potenciál nemovitosti a zvolit správnou prodejní strategii.
              </p>
            </li>
            <li>
              <span className="pillar-n tnum">02</span>
              <h3>Vlastní marketingový tým</h3>
              <p>
                Profesionální fotografie, videoprohlídky, záběry z dronu, home staging, půdorysy, cílená reklama na sociálních sítích
                a prezentace na hlavních realitních portálech.
              </p>
            </li>
            <li>
              <span className="pillar-n tnum">03</span>
              <h3>Prověření partneři</h3>
              <p>
                Spolupracujeme s prověřenými advokáty, finančními poradci a dalšími odborníky, aby byl obchod bezpečný a hladký.
              </p>
            </li>
            <li>
              <span className="pillar-n tnum">04</span>
              <h3>Egypt</h3>
              <p>
                Apartmány a vily u Rudého moře ukážeme osobně i na videu, vysvětlíme celý postup koupě a zajistíme právní kontrolu.
              </p>
            </li>
          </ul>

          <div className="about-foot">
            <div className="areas" aria-label="Lokality">
              {["Jaroměř", "Dvůr Králové n. L.", "Hradec Králové", "Náchod", "Trutnov", "Hurghada", "Sahl Hasheesh", "El Gouna"].map((a) => (
                <span key={a}>{a}</span>
              ))}
            </div>
            <div className="about-contact">
              <div>
                <strong>{CONTACT.person}</strong>
                <span>{CONTACT.role}</span>
              </div>
              <a className="tnum" href={CONTACT.phoneHref}>
                <IconPhone /> {CONTACT.phone}
              </a>
              <a href={`mailto:${CONTACT.email}`}>
                <IconMail /> {CONTACT.email}
              </a>
            </div>
          </div>
        </div>
      </section>
      <ReviewsSection />
    </>
  );
}
