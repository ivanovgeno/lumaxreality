import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Company, Disputes, Legal, LEGAL_FROM, Mail, Phone } from "@/components/Legal";

export const metadata: Metadata = pageMeta({
  path: "/obchodni-podminky",
  preview: "obchodni-podminky",
  title: "Obchodní podmínky",
  description: "Všeobecné obchodní podmínky a etický kodex realitní kanceláře LUMAX REALITY s.r.o.",
});

export default function Podminky() {
  return (
    <Legal path="/obchodni-podminky" title="Obchodní podmínky">
      <p>
        <Company /> (dále jen „RK“). Kontakt: <Phone />, <Mail />.
      </p>

      <h2>1. Úvodní ustanovení</h2>
      <ul>
        <li>
          Tyto obchodní podmínky upravují podle § 1751 zákona č. 89/2012 Sb., občanský zákoník, vzájemná práva a povinnosti RK a zákazníka,
          zejména při uzavření zprostředkovatelské smlouvy. Realitní zprostředkování se řídí také zákonem č. 39/2020 Sb., o realitním
          zprostředkování.
        </li>
        <li>Zprostředkovatelská smlouva se uzavírá písemně. Ujednání v ní mají přednost před těmito podmínkami.</li>
        <li>
          Zákazníkem je fyzická nebo právnická osoba, které RK na základě zprostředkovatelské smlouvy poskytuje za odměnu realitní služby.
          Není jím druhá strana zprostředkovávané smlouvy, tedy osoba, kterou RK při poskytování služeb vyhledala.
        </li>
        <li>Realitním makléřem je fyzická osoba, která pro RK na základě smluvního vztahu s RK realitní služby vykonává.</li>
      </ul>

      <h2>2. Služby RK</h2>
      <p>Standardní služby RK zahrnují podle povahy obchodu zejména:</p>
      <ul>
        <li>prohlídku nemovitosti a doporučení kupní ceny nebo výše nájemného,</li>
        <li>inzerci na webu www.lumaxreality.cz a na realitních portálech,</li>
        <li>marketingovou strategii a propagaci nemovitosti,</li>
        <li>obstarání výpisu z katastru nemovitostí a kopie katastrální mapy, jde-li o prodej,</li>
        <li>zajištění prohlídek se zájemci,</li>
        <li>uzavření rezervační dohody se zájemcem a organizační podporu při jednání smluvních stran,</li>
        <li>
          zajištění smluvní dokumentace, tedy zejména kupní nebo nájemní smlouvy, smlouvy o převodu družstevního podílu a návrhu na vklad do
          katastru, a úschovy kupní ceny u advokáta,
        </li>
        <li>organizaci podpisu smluv, podání návrhu na vklad a předání nemovitosti s předávacím protokolem a odečtem měřidel.</li>
      </ul>
      <p>Konkrétní rozsah služeb, výši odměny a její splatnost určuje vždy zprostředkovatelská smlouva.</p>

      <h2>3. Reklamace</h2>
      <ul>
        <li>
          Makléři sdělují zákazníkům objektivní informace o stavu nemovitosti. RK neodpovídá za škodu, která vznikne tím, že zákazník údaje o
          nemovitosti zamlčel nebo uvedl nepravdivě. Před koupí doporučujeme nechat stav nemovitosti posoudit nezávislým odborníkem.
        </li>
        <li>
          Výhrady ke službám (reklamaci) můžete uplatnit v sídle RK, na telefonu <Phone /> nebo na <Mail />.
        </li>
        <li>
          Reklamaci vyřídíme bez zbytečného odkladu, nejpozději do 5 pracovních dnů od uplatnění, pokud se písemně nedohodneme jinak. O výsledku
          vás informujeme.
        </li>
        <li>Je-li reklamace oprávněná, závadu na své náklady odstraníme nebo poskytneme přiměřenou slevu z odměny.</li>
      </ul>

      <h2>4. Další ujednání</h2>
      <ul>
        <li>RK je pojištěna pro případ povinnosti nahradit škodu způsobenou při poskytování realitních služeb, jak vyžaduje zákon.</li>
        <li>
          RK je povinnou osobou podle zákona č. 253/2008 Sb., o některých opatřeních proti legalizaci výnosů z trestné činnosti a financování
          terorismu. Zákazníka proto identifikuje, v zákonem stanovených případech kontroluje a údaje po stanovenou dobu uchovává. Od 10.
          července 2027 se použije také přímo účinné nařízení (EU) 2024/1624.
        </li>
        <li>
          Spotřebitel může za podmínek zákona odstoupit od zprostředkovatelské smlouvy uzavřené mimo obchodní prostory nebo na dálku do 14 dnů.
          Podrobnosti a formulář najdete v <Link href="/pouceni-spotrebitele">poučení spotřebitele</Link>.
        </li>
        <li>
          Jak zpracováváme osobní údaje a používáme cookies, popisují <Link href="/ochrana-osobnich-udaju">zásady ochrany osobních údajů</Link> a{" "}
          <Link href="/zasady-cookies">zásady cookies</Link>.
        </li>
      </ul>

      <h2>5. Nabídky na webu</h2>
      <ul>
        <li>
          Inzeráty mají informativní charakter. Nejsou nabídkou podle § 1731 a § 1732 ani veřejným příslibem podle § 1733 občanského zákoníku.
        </li>
        <li>Údaje o nemovitostech vycházejí z podkladů vlastníků. Fotografie a videa se mohou lišit od aktuálního stavu.</li>
        <li>U cen v cizí měně je přepočet podle kurzu ČNB orientační. Rozhoduje cena v měně uvedené v inzerátu.</li>
        <li>Výpočet splátky hypotéky je orientační a není nabídkou úvěru.</li>
        <li>Na tomto webu se neuzavírají smlouvy. Odesláním formuláře nám pouze posíláte dotaz nebo poptávku.</li>
      </ul>

      <h2>6. Řešení sporů</h2>
      <Disputes />

      <h2>7. Závěrečná ustanovení</h2>
      <ul>
        <li>Je-li některé ustanovení neplatné nebo neúčinné, ostatní tím nejsou dotčena.</li>
        <li>
          Podmínky můžeme měnit zveřejněním nového znění na tomto webu. Smlouvy uzavřené dříve se řídí zněním účinným v den jejich uzavření,
          pokud se nedohodneme jinak.
        </li>
        <li>Toto znění je účinné od {LEGAL_FROM} a nahrazuje podmínky ze dne 28. 5. 2026.</li>
      </ul>

      <h2 id="eticky-kodex">Etický kodex</h2>
      <ul>
        <li>Makléř jedná v souladu s právními předpisy, dobrými mravy a pravidly slušného chování.</li>
        <li>Jedná ve prospěch klienta. Hrozí-li poškození jedné ze stran, obchod neuzavře.</li>
        <li>Nezneužije důvěry klienta, neuvede ho v omyl a nezamlčí mu nic podstatného pro sjednávaný obchod.</li>
        <li>Klienta pravidelně a pravdivě informuje o průběhu zakázky a je mu k dispozici až do uzavření obchodu.</li>
        <li>Dodržuje dohody a domluvené termíny. Když to není možné, včas se omluví a zajistí náhradní řešení.</li>
        <li>Jedná pouze na základě dohody a v rozsahu pověření, které od klienta dostal.</li>
        <li>Se všemi klienty jedná bez předsudků a nečiní mezi nimi rozdíly.</li>
        <li>Nezapojuje se do nekalé soutěže a nepoškozuje jiné makléře ani konkurenční společnosti.</li>
        <li>Dbá na dobré jméno kanceláře i profese a neustále si doplňuje odborné znalosti.</li>
      </ul>
    </Legal>
  );
}
