import type { Metadata } from "next";
import { Rich } from "@/components/Rich";
import { t, tPhoto } from "@/lib/texts";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { IconArrow } from "@/components/icons";

export const generateMetadata = (): Metadata => pageMeta({
  path: "/sluzby",
  preview: "sluzby",
  title: "Realitní služby od odhadu po předání",
  description: "Prodej, pronájem a výkup nemovitostí, odhad ceny, smluvní dokumentace, příprava a focení, inzerce na více než 30 portálech a pomoc s financováním.",
});

export const dynamic = "force-dynamic"; // texts and photos come from the admin

type Service = { img: string; alt: string; link?: { href: string; label: string } };

const SERVICES: Service[] = [
  {
    img: "prodej",
    alt: "Rodinný dům se zahradou z dronu",
    link: { href: "/chci-prodat", label: "Chci prodat" },
  },
  {
    img: "pronajem",
    alt: "Zařízený obývací pokoj v bytě",
  },
  {
    img: "smlouvy",
    alt: "Pracovní stůl u okna",
  },
  {
    img: "priprava",
    alt: "Kuchyně připravená na focení s prostřeným stolem",
    link: { href: "/jak-prodavame", label: "Jak prodáváme" },
  },
  {
    img: "inzerce",
    alt: "Pohled shora, pozemek s domem je barevně zvýrazněný proti okolí",
  },
  {
    img: "financovani",
    alt: "Terasa s posezením a výhledem do zahrady",
  },
  {
    img: "odhad",
    alt: "Bytové domy ve městě z dronu",
    link: { href: "/chci-prodat#odhad", label: "Odhad ceny zdarma" },
  },
  {
    img: "vykup",
    alt: "Řada městských domů z dronu",
  },
];

export default function Sluzby() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>{t("svc.h")}</h1>
        <p className="lede">
          <Rich k="svc.p" />
        </p>
      </header>
      <ul className="svc-cards">
        {SERVICES.map((s, i) => (
          <li key={s.img} className="card svc-card">
            <img {...tPhoto(`svc.${s.img}.photo`, s.alt)} width={1080} height={810} loading={i < 3 ? "eager" : "lazy"} />
            <div className="svc-body">
              <h2>{t(`svc.${s.img}.h`)}</h2>
              <p className="svc-lead">
                <Rich k={`svc.${s.img}.lead`} />
              </p>
              <p>
                <Rich k={`svc.${s.img}.p`} />
              </p>
              {s.link ? (
                <Link href={s.link.href} className="link-arrow">
                  {s.link.label} <IconArrow />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
        <li className="card svc-card svc-ask">
          <h2>{t("svc.ask.h")}</h2>
          <p>
            <Rich k="svc.ask.p" />
          </p>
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
