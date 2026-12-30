import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { office } from "@/lib/office";
import { Legal } from "@/components/Legal";
import { CookieSettings } from "@/components/Measure";
import { getContent } from "@/lib/content";
import { measures, type Tracking } from "@/lib/tracking";

export const metadata: Metadata = pageMeta({
  path: "/zasady-cookies",
  preview: "zasady-cookies",
  title: "Zásady cookies",
  description: "Jaké cookies web LUMAX Reality ukládá, k čemu slouží a jak je smazat.",
});

/** Only the services that are really switched on, so the page always says the truth. */
const services = (t: Tracking) =>
  [
    t.ga4 && ["Google Analytics", "_ga, _ga_*", "Statistika: návštěvnost a používání webu", "2 roky"],
    t.gads && ["Google Ads", "_gcl_au, _gcl_aw a cookies Googlu", "Reklama: měření reklamy a připomenutí nabídek", "90 dní, cookies Googlu podle jeho zásad"],
    t.meta && ["Meta (Facebook, Instagram)", "_fbp, _fbc", "Reklama: měření reklamy a připomenutí nabídek", "90 dní"],
    t.tiktok && ["TikTok", "_ttp, _tt_enable_cookie, ttcsid", "Reklama: měření reklamy a připomenutí nabídek", "až 13 měsíců"],
    (t.sklikRtg || t.sklikConv) && ["Sklik (Seznam.cz)", "cookies Seznamu", "Reklama: měření reklamy a připomenutí nabídek", "podle zásad Seznam.cz"],
    t.gtm && ["Google Tag Manager", "vlastní neukládá", "Spouští další měřicí kódy, jen při souhlasu se statistikou i reklamou", "bez cookies"],
  ].filter((r): r is string[] => Array.isArray(r));

export default function Cookies() {
  const contact = office();
  const t = getContent("tracking");
  const on = measures(t);
  return (
    <Legal path="/zasady-cookies" title="Zásady cookies">
        <p>
          Cookies jsou malé soubory, které si prohlížeč ukládá při návštěvě webu. {on
            ? "Nezbytné cookies ukládáme vždy, měřicí a reklamní jen s vaším souhlasem."
            : "Na tomto webu je používáme jen tam, kde jsou nutné, a nesledujeme vás pro reklamu."}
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
            {on ? (
              <tr>
                <td>lumax_consent</td>
                <td>Pamatuje si vaši volbu v cookie liště.</td>
                <td>6 měsíců</td>
              </tr>
            ) : null}
          </tbody>
        </table>
        {on ? (
          <>
            <p>Tyto cookies jsou nezbytné, a proto k nim nepotřebujeme souhlas.</p>
            <h2>Statistika a reklama</h2>
            <p>
              Následující služby se načtou, až když s nimi v cookie liště souhlasíte. Předáváme jim, které stránky a nemovitosti jste si
              prohlédli a že jste odeslali formulář nebo klikli na telefon či e-mail, nikdy ne text vaší zprávy.
            </p>
            <div className="legal-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Služba</th>
                    <th>Cookies</th>
                    <th>Účel</th>
                    <th>Platnost</th>
                  </tr>
                </thead>
                <tbody>
                  {services(t).map((r) => (
                    <tr key={r[0]}>
                      {r.map((c) => (
                        <td key={c}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Souhlas můžete kdykoli změnit nebo odvolat: <CookieSettings />.
            </p>
          </>
        ) : (
          <p>
            Tato cookie je nezbytná pro fungování administrace, a proto k ní nepotřebujeme souhlas. Měřicí ani reklamní cookies nyní
            nepoužíváme. Pokud je v budoucnu zapneme, nejdřív vás o souhlas požádáme a tuto stránku doplníme.
          </p>
        )}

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
          Dotazy posílejte na <a href={`mailto:${contact.email}`}>{contact.email}</a>. Více o zpracování údajů najdete v{" "}
          <Link href="/ochrana-osobnich-udaju">zásadách ochrany osobních údajů</Link>.
        </p>
    </Legal>
  );
}
