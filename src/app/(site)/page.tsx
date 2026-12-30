import Link from "next/link";
import { countListings, findListings, places, type PlaceCount } from "@/lib/listings";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { SearchBar } from "@/components/SearchBar";
import { BuyerSection } from "@/components/BuyerSection";
import { getContent } from "@/lib/content";
import { isDirector, team } from "@/lib/team";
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

function Places({ path, id, country, items }: { path: string; id: string; country: "CZ" | "EG"; items: PlaceCount[] }) {
  return (
    <ul className="place-list">
      {items.map((p) => (
        <li key={p.name}>
          <Link href={`${path}?place=${encodeURIComponent(`${country}:${p.name}`)}#${id}`}>
            {p.name} <span className="tnum">{p.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const cz = countListings({ country: "CZ" });
  const eg = countListings({ country: "EG" });
  // Both markets in every row: two Czech, two Egyptian, newest first.
  const czNew = findListings({ country: "CZ", limit: 4 });
  const egNew = findListings({ country: "EG", limit: 4 });
  const newest = [czNew.slice(0, 2), egNew.slice(0, 2), czNew.slice(2, 4), egNew.slice(2, 4)].flat();
  const czPlaces = places("CZ");
  const egPlaces = places("EG");

  const teamPhoto = getContent("team").url;
  const leaders = team().filter(isDirector);

  return (
    <>
      <section className="hero" aria-label="Dva trhy, jedna kancelář">
        <Link href="/cesko" className="market market-cz">
          <img src="/photos/hero-cz.webp" alt="Rodinný dům v Turnově při západu slunce" fetchPriority="high" />
          <span className="market-label">
            <span className="market-name">
              <IconPin />
              Česká republika
            </span>
            <span className="count tnum">{cz} {pluralOffers(cz)}</span>
          </span>
        </Link>
        <Link href="/egypt" className="market market-eg">
          <img src="/photos/hero-eg.webp" alt="Vila s osvětleným bazénem v Sahl Hasheesh večer" fetchPriority="high" />
          <span className="market-label">
            <span className="market-name">
              <IconPin />
              Egypt
            </span>
            <span className="count tnum">{eg} {pluralOffers(eg)}</span>
          </span>
        </Link>
        <div className="hero-center">
          <h1>
            Maximum <em>pro váš domov</em>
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

      <BuyerSection place="CZ" />

      <section className="section-tight" aria-labelledby="trhy">
        <div className="wrap">
          <div className="section-head">
            <h2 id="trhy">Kde prodáváme</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <div className="split">
            <div className="split-tile">
              <img src="/photos/cesko-obec.webp" alt="" loading="lazy" />
              <h3>
                <Link href="/cesko">Česká republika</Link>
              </h3>
              <Places path="/cesko" id="nabidka-cesko" country="CZ" items={czPlaces} />
              <Link href="/cesko" className="link-arrow">
                Nabídka v České republice <IconArrow />
              </Link>
            </div>
            <div className="split-tile">
              <img src="/photos/egypt.webp" alt="" loading="lazy" />
              <h3>
                <Link href="/egypt">Egypt</Link>
              </h3>
              <Places path="/egypt" id="nabidka-egypt" country="EG" items={egPlaces} />
              <Link href="/egypt" className="link-arrow">
                Nabídka v Egyptě <IconArrow />
              </Link>
            </div>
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
              podle skutečného trhu a vedeme celý obchod až k podpisu. Spolupracujeme s{" "}
              <a href="https://www.ppsadvokati.cz/tym/frantisek-divisek" target="_blank" rel="noopener">
                PPS advokáti Hradec Králové
              </a>{" "}
              a{" "}
              <a href="https://www.ivproduction.cz/" target="_blank" rel="noopener">
                Iv Production
              </a>
              .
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
          {/* the team photo from Administrace → Web; until it exists the frame shows the logo */}
          <figure className="team-photo" data-empty={teamPhoto ? undefined : "true"}>
            {teamPhoto ? (
              <img src={teamPhoto} alt="Tým LUMAX Reality" loading="lazy" />
            ) : (
              <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} loading="lazy" />
            )}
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
            <ul className="leaders">
              {leaders.map((m) => (
                <li key={m.key}>
                  <strong>{m.name}</strong>
                  <span>{m.title}</span>
                  {m.phone ? (
                    <a className="tnum" href={`tel:${m.phone.replace(/\s/g, "")}`}>
                      <IconPhone /> {m.phone}
                    </a>
                  ) : null}
                  {m.email ? (
                    <a href={`mailto:${m.email}`}>
                      <IconMail /> {m.email}
                    </a>
                  ) : (
                    <Link href="/o-nas#tym">
                      <IconMail /> Napsat zprávu
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <Link href="/o-nas" className="link-arrow">
              Více o nás <IconArrow />
            </Link>
          </div>
        </div>
      </section>
      <ReviewsSection />
    </>
  );
}
