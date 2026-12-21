import type { Metadata } from "next";
import { CONTACT } from "@/components/site";

export const metadata: Metadata = { title: "Ochrana osobních údajů", robots: { index: false } };

export default function Gdpr() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Ochrana osobních údajů</h1>
      </header>
      <div className="prose section" style={{ paddingTop: 0 }}>
        <p>
          Správcem osobních údajů je {CONTACT.company}, {CONTACT.street}, {CONTACT.city}, IČO {CONTACT.ico}. Údaje, které
          odešlete formulářem na tomto webu (jméno, telefon, e-mail, zpráva a údaje o nemovitosti), zpracováváme jen
          proto, abychom vyřídili váš dotaz nebo poptávku.
        </p>
        <p>
          Pokud si zapnete upozornění na nové nabídky, zpracováváme váš e-mail a parametry hledání na základě vašeho souhlasu, dokud
          upozornění nezrušíte. Zrušit ho můžete odkazem v každém e-mailu.
        </p>
        <p>
          Údaje nepředáváme třetím stranám pro marketing. Kdykoli můžete požádat o jejich výpis, opravu nebo výmaz na{" "}
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
        </p>
        <p>
          <strong>Text je pracovní a před spuštěním webu ho musí schválit kancelář.</strong>
        </p>
      </div>
    </div>
  );
}
