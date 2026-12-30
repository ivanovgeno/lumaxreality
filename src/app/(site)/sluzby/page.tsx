import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { IconArrow } from "@/components/icons";

export const metadata: Metadata = pageMeta({
  path: "/sluzby",
  preview: "sluzby",
  title: "Realitní služby od odhadu po předání",
  description: "Prodej, pronájem a výkup nemovitostí, odhad ceny, smluvní dokumentace, příprava a focení, inzerce na více než 30 portálech a pomoc s financováním.",
});

type Service = { h: string; img: string; alt: string; lead: string; text: string; link?: { href: string; label: string } };

const SERVICES: Service[] = [
  {
    h: "Prodej nemovitosti",
    img: "prodej",
    alt: "Rodinný dům se zahradou z dronu",
    lead: "Postaráme se o vše od první schůzky přes inzerci a osobní prohlídky až po podpis smluv a zaplacení kupní ceny.",
    text: "Obvyklou cenu ve vaší lokalitě zjistíme z cenových map a najdeme přednosti, které mohou cenu zvýšit. Nemovitost nabídneme i investorům, se kterými spolupracujeme, a pokud to dává smysl, zajistíme prodej v aukci.",
    link: { href: "/chci-prodat", label: "Chci prodat" },
  },
  {
    h: "Pronájem nemovitosti",
    img: "pronajem",
    alt: "Zařízený obývací pokoj v bytě",
    lead: "Zájemce o pronájem osobně prověříme, abyste měli větší jistotu včasného placení i slušného zacházení s nemovitostí.",
    text: "Na jednu nabídku se často ozve spousta lidí a prohlídek může být nespočet. Vybereme za vás vhodné zájemce, zorganizujeme prohlídky a připravíme smlouvy k podpisu.",
  },
  {
    h: "Smlouvy a právní služby",
    img: "smlouvy",
    alt: "Pracovní stůl u okna",
    lead: "Dobře připravená smlouva je základ každého obchodu. Proto na ní spolupracujeme s advokáty.",
    text: "Připravíme smlouvy zprostředkovatelské, rezervační i kupní a předávací protokoly. Pomůžeme i tehdy, když s námi nemovitost neprodáváte ani nekupujete.",
  },
  {
    h: "Příprava nemovitosti",
    img: "priprava",
    alt: "Kuchyně připravená na focení s prostřeným stolem",
    lead: "Přijít s fotoaparátem a udělat pár fotek dnes nestačí. Nemovitost připravíme tak, aby se prodala za co nejlepší cenu.",
    text: "Zajistíme vystěhování, úklid a home staging, profesionální fotografie a video nebo 3D prohlídku v systému Matterport.",
    link: { href: "/jak-prodavame", label: "Jak prodáváme" },
  },
  {
    h: "Inzerce",
    img: "inzerce",
    alt: "Pohled shora, pozemek s domem je barevně zvýrazněný proti okolí",
    lead: "Inzerujeme na více než 30 realitních serverech včetně Sreality a Reality iDNES. Samotný inzerát ale nestačí.",
    text: "Nemovitost dostane vlastní webovou stránku s adresou, kterou můžete sami sdílet třeba na Facebooku. Informaci o ní pošleme i investorům z našich kontaktů.",
  },
  {
    h: "Financování",
    img: "financovani",
    alt: "Terasa s posezením a výhledem do zahrady",
    lead: "Našli jste vysněné bydlení, ale stojí víc, než máte naspořeno? Pomůžeme s financováním, například hypotékou.",
    text: "Spolupracujeme s finančními poradci, kteří sledují aktuální situaci na trhu a představí vám dostupné možnosti.",
  },
  {
    h: "Odhad nemovitosti",
    img: "odhad",
    alt: "Bytové domy ve městě z dronu",
    lead: "Cenu posoudíme podle znalosti místního trhu, aktuálních trendů a poptávky.",
    text: "Dostanete realistický odhad, díky kterému nemovitost nenadhodnotíte ani nepodhodnotíte.",
    link: { href: "/chci-prodat#odhad", label: "Odhad ceny zdarma" },
  },
  {
    h: "Výkup nemovitostí",
    img: "vykup",
    alt: "Řada městských domů z dronu",
    lead: "Spolupracujeme s investory, kteří nemovitosti vykupují a pomáhají řešit exekuce a insolvence.",
    text: "Pokud jste se dostali do tíživé situace, ozvěte se nám. Projdeme s vámi, jaké máte možnosti.",
  },
];

export default function Sluzby() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Služby</h1>
        <p className="lede">
          Kromě prodeje a pronájmu vám pomůžeme se vším, co je při prodeji nebo koupi nemovitosti potřeba.
        </p>
      </header>
      <ul className="svc-cards">
        {SERVICES.map((s, i) => (
          <li key={s.h} className="card svc-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/photos/sluzby/${s.img}.webp`} alt={s.alt} width={1080} height={810} loading={i < 3 ? "eager" : "lazy"} />
            <div className="svc-body">
              <h2>{s.h}</h2>
              <p className="svc-lead">{s.lead}</p>
              <p>{s.text}</p>
              {s.link ? (
                <Link href={s.link.href} className="link-arrow">
                  {s.link.label} <IconArrow />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
        <li className="card svc-card svc-ask">
          <h2>Nevíte, co z toho potřebujete?</h2>
          <p>Zavolejte nebo napište. Projdeme vaši situaci a řekneme vám, čím začít.</p>
          <Link href="/chci-prodat" className="btn btn-gold">
            Chci prodat nemovitost
          </Link>
          <Link href="/o-nas#tym" className="btn btn-line">
            Napsat makléři
          </Link>
        </li>
      </ul>
    </div>
  );
}
