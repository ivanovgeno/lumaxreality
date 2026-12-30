import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Company, Legal, Mail, Phone } from "@/components/Legal";
import { office } from "@/lib/office";

export const metadata: Metadata = pageMeta({
  path: "/oznamovaci-system",
  preview: "oznamovaci-system",
  title: "Vnitřní oznamovací systém",
  description: "Jak v LUMAX REALITY s.r.o. oznámit protiprávní jednání podle zákona o ochraně oznamovatelů.",
});

const AREAS = [
  "finančních služeb, povinného auditu a jiných ověřovacích služeb, finančních produktů a finančních trhů",
  "daně z příjmů právnických osob",
  "předcházení legalizaci výnosů z trestné činnosti a financování terorismu",
  "ochrany spotřebitele",
  "souladu s požadavky na výrobky včetně jejich bezpečnosti",
  "bezpečnosti dopravy, přepravy a provozu na pozemních komunikacích",
  "ochrany životního prostředí",
  "bezpečnosti potravin a krmiv a ochrany zvířat a jejich zdraví",
  "radiační ochrany a jaderné bezpečnosti",
  "hospodářské soutěže, veřejných dražeb a zadávání veřejných zakázek",
  "ochrany vnitřního pořádku a bezpečnosti, života a zdraví",
  "ochrany osobních údajů, soukromí a bezpečnosti sítí elektronických komunikací a informačních systémů",
  "ochrany finančních zájmů Evropské unie",
  "fungování vnitřního trhu včetně ochrany hospodářské soutěže a státní podpory podle práva Evropské unie",
];

export default function Oznamovani() {
  const contact = office();
  return (
    <Legal path="/oznamovaci-system" title="Vnitřní oznamovací systém">
      <p>
        <Company /> (dále jen „Společnost“) umožňuje oznámit protiprávní jednání podle zákona č. 171/2023 Sb., o ochraně oznamovatelů.
      </p>

      <h2>Kde oznámení podat</h2>
      <ul>
        <li>
          Příslušná osoba: {contact.person}, <Phone />, <Mail />. Oznámení přijme osobně, telefonicky i e-mailem.
        </li>
        <li>
          Písemně na adresu {contact.street}, {contact.city}, v obálce označené „VNITŘNÍ OZNAMOVACÍ SYSTÉM“ a „Neotevírat, důvěrné“.
        </li>
        <li>
          Oznámení můžete podat také přímo{" "}
          <a href="https://oznamovatel.justice.cz" target="_blank" rel="noopener">
            Ministerstvu spravedlnosti
          </a>
          , aniž byste se předtím museli obrátit na nás.
        </li>
      </ul>

      <h2>Co lze oznámit</h2>
      <p>
        Protiprávní jednání, o kterém jste se dozvěděli v souvislosti s prací nebo jinou obdobnou činností a které má znaky trestného činu nebo
        přestupku stanoveného zákonem, porušuje zákon o ochraně oznamovatelů, nebo porušuje předpisy v oblasti:
      </p>
      <ul>
        {AREAS.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p>Oznamujte jen to, o čem se důvodně domníváte, že je to pravda. Vědomě nepravdivé oznámení může být potrestáno.</p>

      <h2>Kdo je chráněn</h2>
      <p>
        Oznámení mohou podat zaměstnanci, osoby samostatně výdělečně činné, společníci, členové orgánů, dobrovolníci, stážisté, dodavatelé i
        uchazeči o tyto činnosti. Chráněny jsou také osoby oznamovateli blízké a ti, kdo s oznámením pomohli. Odvetná opatření, jejich hrozba
        ani pokus o ně nejsou přípustné.
      </p>
      <p>
        Přístup k oznámením má pouze příslušná osoba, která zachovává mlčenlivost. Totožnost oznamovatele ani údaje, ze kterých by se dala
        zjistit, nesdělí bez jeho písemného souhlasu nikomu dalšímu, s výjimkou případů, kdy to orgánům veřejné moci ukládá zákon.
      </p>

      <h2>Jak oznámení vyřídíme</h2>
      <ul>
        <li>Přijetí oznámení potvrdíme do 7 dnů.</li>
        <li>
          Důvodnost posoudíme a o výsledku vás písemně vyrozumíme do 30 dnů od přijetí. Ve složitých případech můžeme lhůtu prodloužit až o 30
          dnů, nejvýše dvakrát.
        </li>
        <li>Z ústního oznámení pořídíme se souhlasem oznamovatele nahrávku, jinak písemný záznam, ke kterému se může vyjádřit.</li>
        <li>Je-li oznámení důvodné, příslušná osoba navrhne opatření k nápravě a o přijatém opatření vás vyrozumí.</li>
        <li>Oznámení a jejich evidenci uchováváme 5 let. Přístup k nim má pouze příslušná osoba.</li>
      </ul>
    </Legal>
  );
}
