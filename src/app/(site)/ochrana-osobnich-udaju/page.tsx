import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Company, Legal, Mail, Phone } from "@/components/Legal";
import { getContent } from "@/lib/content";
import { capiConfigured } from "@/lib/meta-capi";
import { measures } from "@/lib/tracking";

export const metadata: Metadata = pageMeta({
  path: "/ochrana-osobnich-udaju",
  preview: "ochrana-osobnich-udaju",
  title: "Ochrana osobních údajů",
  description: "Jak LUMAX REALITY s.r.o. zpracovává osobní údaje podle GDPR, komu je předává a jaká máte práva.",
});

const PURPOSES = [
  ["Vyřízení dotazu nebo poptávky z webu", "jednání o smlouvě na vaši žádost, čl. 6 odst. 1 písm. b) GDPR", "do vyřízení, nejdéle 3 roky"],
  ["Uzavření a plnění smlouvy", "plnění smlouvy, čl. 6 odst. 1 písm. b) GDPR", "po dobu smlouvy a běhu promlčecích lhůt"],
  ["Identifikace klienta, účetnictví a daně", "právní povinnost, čl. 6 odst. 1 písm. c) GDPR", "po dobu, kterou stanoví zákon"],
  ["Zasílání nabídek podle zadání „Buďte první“", "váš souhlas, čl. 6 odst. 1 písm. a) GDPR", "do odhlášení, nejdéle 3 roky"],
  ["Obdobná obchodní sdělení klientům a ochrana našich práv", "oprávněný zájem, čl. 6 odst. 1 písm. f) GDPR", "3 roky, nebo do vaší námitky"],
];

const MEASURING = ["Statistika návštěvnosti a cílená reklama", "váš souhlas v cookie liště, čl. 6 odst. 1 písm. a) GDPR", "do odvolání souhlasu, nejdéle podle platnosti cookies"];

export default function Gdpr() {
  const t = getContent("tracking");
  const on = measures(t);
  const partners = [
    t.ga4 || t.gads || t.gtm ? "Google" : null,
    t.meta ? "Meta (Facebook, Instagram)" : null,
    t.tiktok ? "TikTok" : null,
    t.sklikRtg || t.sklikConv ? "Seznam.cz" : null,
  ].filter(Boolean);
  return (
    <Legal path="/ochrana-osobnich-udaju" title="Ochrana osobních údajů">
      <h2>Kdo údaje zpracovává</h2>
      <p>
        Správcem je <Company />. Kontakt: <Phone />, <Mail />. Pověřence pro ochranu osobních údajů jsme nejmenovali. Postupujeme podle nařízení
        (EU) 2016/679 (GDPR) a zákona č. 110/2019 Sb., o zpracování osobních údajů.
      </p>

      <h2>Jaké údaje zpracováváme</h2>
      <p>
        Jméno a příjmení, telefon, e-mail, text zprávy a údaje o nemovitosti, kterou nabízíte nebo hledáte. Pokud s námi uzavřete smlouvu, také
        adresu, identifikační údaje, bankovní spojení, u podnikatelů IČO a DIČ a další údaje nutné pro obchod. Údaje máme od vás, případně
        z veřejných rejstříků, například z katastru nemovitostí. S formulářem se uloží i to, ze kterého webu nebo reklamy jste k nám přišli.
        Kvůli ochraně před roboty si nejdéle na den necháme otisk vaší IP adresy, ne adresu samotnou.
      </p>
      <p>Údaje nám poskytnout nemusíte. Bez kontaktu vám ale nemůžeme odpovědět a bez údajů ze smlouvy ji nelze uzavřít.</p>

      <h2>Proč a jak dlouho</h2>
      <div className="legal-scroll">
        <table>
          <thead>
            <tr>
              <th>Účel</th>
              <th>Právní základ</th>
              <th>Doba</th>
            </tr>
          </thead>
          <tbody>
            {(on ? [...PURPOSES, MEASURING] : PURPOSES).map((r) => (
              <tr key={r[0]}>
                {r.map((c) => (
                  <td key={c}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Komu údaje předáváme</h2>
      <p>
        Údaje neprodáváme. V nezbytném rozsahu se k nim dostanou naši makléři, dodavatelé webu, hostingu a e-mailových služeb, advokáti, daňoví a
        účetní poradci, finanční poradci, pokud o financování požádáte, a orgány veřejné správy, pokud to ukládá zákon. Do zemí mimo Evropský
        hospodářský prostor je předáme jen tehdy, když je to nutné pro obchod, který si přejete uzavřít (například koupi v Egyptě), nebo se
        zárukami podle GDPR.
      </p>
      {on ? (
        <p>
          Pokud v cookie liště souhlasíte se statistikou nebo reklamou, dostávají údaje o vaší návštěvě také {partners.join(", ")}. Tyto služby je
          mohou zpracovávat i mimo Evropský hospodářský prostor, zejména v USA, se zárukami podle GDPR.
          {t.meta && capiConfigured()
            ? " Při souhlasu s reklamou předáme po odeslání formuláře společnosti Meta i váš e-mail a telefon v zašifrované podobě (otisk SHA-256), aby poznala, že poptávku přinesla její reklama."
            : ""}
        </p>
      ) : null}
      <p>Zprávu, kterou napíšete konkrétnímu makléři, dostane tento makléř a vedení kanceláře.</p>

      <h2>Vaše práva</h2>
      <ul>
        <li>přístup k údajům a jejich kopie, oprava nebo výmaz,</li>
        <li>omezení zpracování a přenositelnost údajů,</li>
        <li>odvolání souhlasu kdykoli, u zasílání nabídek odkazem v každém e-mailu,</li>
        <li>námitka proti zpracování z oprávněného zájmu; přímý marketing po ní vždy ukončíme,</li>
        <li>
          stížnost u Úřadu pro ochranu osobních údajů,{" "}
          <a href="https://uoou.gov.cz" target="_blank" rel="noopener">
            uoou.gov.cz
          </a>
          .
        </li>
      </ul>
      <p>
        Žádost pošlete na <Mail />. Odpovíme bez zbytečného odkladu, nejpozději do jednoho měsíce. O automatizovaném rozhodování ani profilování
        s právními účinky u nás nejde.
      </p>
      <p>
        Cookies a obsah z jiných služeb popisují <Link href="/zasady-cookies">zásady cookies</Link>.
      </p>
    </Legal>
  );
}
