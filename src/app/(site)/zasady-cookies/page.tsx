import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT } from "@/components/site";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Zásady cookies", description: "Jaké cookies web LUMAX Reality ukládá a jak je smazat." };

export default function Cookies() {
  return (
    <Legal path="/zasady-cookies" title="Zásady cookies">
        <p>
          Cookies jsou malé soubory, které si prohlížeč ukládá při návštěvě webu. Na tomto webu je používáme jen tam, kde jsou
          nutné, a nesledujeme vás pro reklamu.
        </p>

        <h2>Cookies, které ukládáme my</h2>
        <table>
          <thead>
            <tr>
              <th>Název</th>
              <th>K čemu slouží</th>
              <th>Platnost</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>lumax_admin</td>
              <td>Přihlášení makléřů do administrace. Návštěvníkům webu se neukládá.</td>
              <td>12 hodin</td>
            </tr>
          </tbody>
        </table>
        <p>
          Tato cookie je nezbytná pro fungování administrace, a proto k ní nepotřebujeme souhlas. Měřicí ani reklamní cookies
          nyní nepoužíváme. Pokud je v budoucnu zapneme, nejdřív vás o souhlas požádáme a tuto stránku doplníme.
        </p>

        <h2>Obsah z jiných služeb</h2>
        <p>Některé části stránek načítáme od jiných poskytovatelů. Ti mohou zpracovávat vaši IP adresu a ukládat vlastní cookies podle svých zásad:</p>
        <ul>
          <li>
            <strong>Mapa u nemovitosti a na stránkách O nás a Realizováno:</strong> OpenStreetMap.
          </li>
          <li>
            <strong>Video u nemovitosti:</strong> YouTube v režimu se zvýšenou ochranou soukromí, Vimeo nebo náš vlastní server.
          </li>
          <li>
            <strong>3D prohlídka:</strong> Matterport, načte se až po kliknutí.
          </li>
          <li>
            <strong>Ukázky videí z Instagramu, TikToku a YouTube:</strong> přehrávač se načte až po kliknutí na tlačítko Přehrát.
          </li>
        </ul>

        <h2>Jak cookies smazat nebo zakázat</h2>
        <p>
          Cookies můžete kdykoli smazat nebo zablokovat v nastavení svého prohlížeče. Web bude fungovat i bez nich, jen se
          nepřihlásíte do administrace.
        </p>
        <p>
          Dotazy posílejte na <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>. Více o zpracování údajů najdete v{" "}
          <Link href="/ochrana-osobnich-udaju">zásadách ochrany osobních údajů</Link>.
        </p>
    </Legal>
  );
}
