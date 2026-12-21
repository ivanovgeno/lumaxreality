import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT } from "@/components/site";

export const metadata: Metadata = { title: "Obchodní podmínky", robots: { index: false } };

export default function Podminky() {
  return (
    <div className="wrap">
      <header className="page-head">
        <nav className="crumbs" aria-label="Drobečková navigace">
          <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Obchodní podmínky</span>
        </nav>
        <h1>Obchodní podmínky a informace o webu</h1>
      </header>
      <div className="prose legal section" style={{ paddingTop: 0 }}>
        <h2>Provozovatel</h2>
        <p>
          {CONTACT.company}, {CONTACT.street}, {CONTACT.city}, IČO {CONTACT.ico}. Kontakt:{" "}
          <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>, <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
        </p>

        <h2>Realitní zprostředkování</h2>
        <p>
          Zprostředkování prodeje nebo pronájmu nemovitosti se řídí smlouvou o realitním zprostředkování, kterou s klientem
          uzavíráme písemně, a zákonem č. 39/2020 Sb., o realitním zprostředkování. Ve smlouvě je vždy uvedena výše a splatnost
          odměny. Pokud se smlouva od těchto podmínek liší, platí smlouva.
        </p>

        <h2>Nabídky na webu</h2>
        <ul>
          <li>Inzeráty jsou informativní a nejsou návrhem na uzavření smlouvy.</li>
          <li>Údaje o nemovitostech vycházejí z podkladů prodávajících a pronajímatelů. Před podpisem je ověřujeme v katastru a v dokumentech.</li>
          <li>
            U nabídek v cizí měně uvádíme orientační přepočet podle kurzu ČNB. Rozhodující je cena v měně, kterou uvádí
            inzerát.
          </li>
          <li>Výpočet splátky hypotéky je orientační a není nabídkou úvěru.</li>
          <li>Fotografie a videa jsou ilustrační a mohou se lišit od aktuálního stavu nemovitosti.</li>
        </ul>

        <h2>Upozornění na nové nabídky</h2>
        <p>
          Pokud si na webu zapnete upozornění, posíláme vám e-mailem nové nabídky podle vašeho hledání. Upozornění zrušíte odkazem
          v každém e-mailu nebo zprávou na {CONTACT.email}.
        </p>

        <h2>Stížnosti a spory</h2>
        <p>
          Stížnosti přijímáme na {CONTACT.email} nebo v sídle společnosti a vyřídíme je bez zbytečného odkladu. Spotřebitel může
          spor řešit také mimosoudně u České obchodní inspekce (<a href="https://adr.coi.cz" rel="noopener" target="_blank">adr.coi.cz</a>).
        </p>

        <h2>Osobní údaje</h2>
        <p>
          Jak nakládáme s osobními údaji, popisují <Link href="/ochrana-osobnich-udaju">zásady ochrany osobních údajů</Link> a{" "}
          <Link href="/zasady-cookies">zásady cookies</Link>.
        </p>
        <p>
          <strong>Text je pracovní a před spuštěním webu ho musí schválit kancelář, ideálně s advokátem.</strong>
        </p>
      </div>
    </div>
  );
}
