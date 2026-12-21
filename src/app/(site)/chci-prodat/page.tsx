import type { Metadata } from "next";
import Link from "next/link";
import { LeadForm } from "@/components/LeadForm";
import { CONTACT } from "@/components/site";
import { IconCheck, IconPhone } from "@/components/icons";

export const metadata: Metadata = {
  title: "Chci prodat nemovitost",
  description: "Prodej nebo pronájem nemovitosti s LUMAX Reality: odhad ceny zdarma, profesionální foto a video, inzerce na všech portálech.",
};

const STEPS = [
  ["Schůzka a odhad ceny", "Přijedeme, nemovitost projdeme a podle prodaných nemovitostí v okolí navrhneme reálnou cenu."],
  ["Příprava", "Prověříme dokumenty a katastr, doporučíme drobné úpravy, případně home staging."],
  ["Foto, video, dron", "Nemovitost nafotí a natočí náš vlastní tým. Připravíme půdorysy a podle potřeby virtuální prohlídku."],
  ["Inzerce", "Inzerát zveřejníme na webu, na Sreality, iDNES a dalších portálech a spustíme kampaň na sociálních sítích."],
  ["Prohlídky a vyjednávání", "Zájemce prověříme, prohlídky vedeme my a o každé nabídce víte hned."],
  ["Smlouvy a předání", "Kupní smlouvu, úschovu i návrh na vklad zajistí ověřený advokát. Předání nemovitosti sepíšeme s vámi."],
];

export default function ChciProdat() {
  return (
    <>
      <section className="page-hero page-hero-short">
        <img src="/photos/hero-cz.webp" alt="" />
        <div className="wrap">
          <nav className="crumbs" aria-label="Drobečková navigace">
            <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Chci prodat</span>
          </nav>
          <h1>Prodejte s klidem. Zbytek je na nás.</h1>
          <p className="lede">
            Nemovitost připravíme, nafotíme, natočíme a nabídneme těm správným lidem. Vy víte o každém kroku a nic
            nepodepisujete naslepo.
          </p>
        </div>
      </section>

      <div className="wrap two-col section">
        <section aria-labelledby="postup">
          <h2 id="postup" className="h2">
            Jak prodej probíhá
          </h2>
          <ol className="steps steps-col">
            {STEPS.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
          <ul className="service-list" style={{ marginTop: "var(--s-7)" }}>
            {["Odhad ceny zdarma a nezávazně", "Vlastní fotograf a kameraman", "Ověření advokáti a hypoteční poradci", "Jeden makléř od začátku do konce"].map(
              (s) => (
                <li key={s}>
                  <IconCheck /> {s}
                </li>
              ),
            )}
          </ul>
        </section>
        <aside className="aside" id="odhad">
          <div className="form-card">
            <h3>Odhad ceny zdarma</h3>
            <p>Napište nám pár údajů o nemovitosti. Ozveme se a domluvíme schůzku.</p>
            <LeadForm kind="sell" withProperty submitLabel="Chci odhad ceny" />
          </div>
          <a className="btn btn-line tnum" href={CONTACT.phoneHref}>
            <IconPhone /> Raději zavolám: {CONTACT.phone}
          </a>
        </aside>
      </div>
    </>
  );
}
