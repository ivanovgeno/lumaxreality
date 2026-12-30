import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Company, Disputes, Legal, Mail, Phone } from "@/components/Legal";
import { office } from "@/lib/office";

export const metadata: Metadata = pageMeta({
  path: "/pouceni-spotrebitele",
  preview: "pouceni-spotrebitele",
  title: "Poučení spotřebitele",
  description: "Informace pro klienty, kteří jsou spotřebiteli, a formulář pro odstoupení od smlouvy s LUMAX REALITY s.r.o.",
});

export default function Pouceni() {
  const contact = office();
  return (
    <Legal path="/pouceni-spotrebitele" title="Poučení spotřebitele">
      <p>
        <Company /> (dále jen „Společnost“). Kontakt: <Phone />, <Mail />. Poučení je určeno klientům, kteří jsou spotřebiteli.
      </p>

      <h2>Předmět služby</h2>
      <p>
        Společnost zprostředkovává prodej nebo nájem nemovitých věcí a převod družstevních podílů. Cenu a platební podmínky samotného prodeje nebo
        nájmu určuje smlouva s třetí osobou. Dobu trvání smlouvy o realitním zprostředkování (dále jen „Realitní smlouva“) a podmínky jejího
        ukončení nebo prodloužení najdete vždy přímo v ní.
      </p>

      <h2>Cena služby</h2>
      <p>
        Odměna (provize) je určena procentem ze skutečné ceny nebo pevnou částkou, k níž se připočítává DPH. Její výši a splatnost uvádí
        Realitní smlouva. Splatná je nejdříve dnem uzavření zprostředkované smlouvy. Náklady Společnosti jsou zahrnuté v provizi, pokud se
        nedohodneme jinak.
      </p>

      <h2>Práva z vadného plnění</h2>
      <p>
        Realitní smlouva se uzavírá podle zákona č. 39/2020 Sb., o realitním zprostředkování. Práva z vadného plnění se řídí § 1914 a
        následujícími zákona č. 89/2012 Sb., občanský zákoník. Postup reklamace popisují{" "}
        <Link href="/obchodni-podminky">obchodní podmínky</Link>.
      </p>

      <h2>Právo odstoupit od smlouvy do 14 dnů</h2>
      <ul>
        <li>
          Uzavřete-li Realitní smlouvu mimo naše obchodní prostory nebo na dálku, můžete od ní bez udání důvodu odstoupit do 14 dnů ode dne
          uzavření.
        </li>
        <li>
          Stačí jednoznačné prohlášení, například dopisem na adresu sídla nebo e-mailem na <Mail />. Můžete použít formulář níže, není to ale
          povinné. Lhůta je zachována, pokud prohlášení odešlete před jejím uplynutím.
        </li>
        <li>
          Platby, které jsme od vás podle Realitní smlouvy přijali, vrátíme bez zbytečného odkladu, nejpozději do 14 dnů od odstoupení, a to
          stejným způsobem, jakým jste je zaslali, pokud se nedohodneme jinak.
        </li>
        <li>
          Pokud jste výslovně požádali, abychom službu začali poskytovat už během lhůty, zaplatíte při odstoupení poměrnou část ceny za to, co
          bylo do té doby poskytnuto (§ 1834 občanského zákoníku).
        </li>
        <li>
          Právo odstoupit zaniká, když byla služba s vaším předchozím výslovným souhlasem úplně poskytnuta před uplynutím lhůty a před uzavřením
          smlouvy jsme vás na to upozornili.
        </li>
        <li>
          Od 1. ledna 2027 musí smlouvy uzavřené přes on-line rozhraní nabízet i tlačítko pro odstoupení (§ 1830a občanského zákoníku). Na tomto
          webu se smlouvy neuzavírají, odstoupit proto můžete způsoby uvedenými výše.
        </li>
      </ul>

      <h2>Stížnosti a dozor</h2>
      <p>
        Se stížností se můžete obrátit na nás nebo na orgán dozoru. Živnostenskou kontrolu provádí příslušný živnostenský úřad, na ochranu osobních
        údajů dohlíží Úřad pro ochranu osobních údajů a na ochranu spotřebitele Česká obchodní inspekce.
      </p>
      <Disputes />

      <h2 id="formular">Vzorový formulář pro odstoupení od smlouvy</h2>
      <p>Vyplňte tento formulář a pošlete ho zpět pouze v případě, že chcete od smlouvy odstoupit.</p>
      <div className="legal-form">
        <p>
          Adresát: {contact.company}, {contact.street}, {contact.city}, e-mail {contact.email}
        </p>
        <p>Oznamuji, že tímto odstupuji od smlouvy o poskytnutí těchto služeb: smlouva o realitním zprostředkování</p>
        <dl>
          {["Datum uzavření smlouvy", "Jméno a příjmení spotřebitele", "Adresa spotřebitele", "Datum", "Podpis (jen pokud je formulář zasílán v listinné podobě)"].map((t) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd />
            </div>
          ))}
        </dl>
      </div>
    </Legal>
  );
}
