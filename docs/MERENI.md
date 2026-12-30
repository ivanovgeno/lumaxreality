# Měření a reklama

Web je připravený na Google Analytics 4, Google Ads, Meta Pixel (Facebook, Instagram) včetně Conversions API, TikTok, Sklik
a volitelně Google Tag Manager. Dokud není vyplněné žádné ID, nic se neměří a cookie lišta se neukazuje.

## Jak to zapnout

1. V Administraci otevřete **Web → Měření a reklama** a vložte ID služeb, které používáte.
2. Uložte. Na webu se objeví cookie lišta, v patičce odkaz „Nastavení cookies“ a právní stránky se samy doplní o zapnuté služby.
3. Otevřete web v anonymním okně, dejte „Přijmout vše“ a zkontrolujte příchozí události ve službě (viz níže).

| Služba | Co založit | Co vložit | Kde ověřit |
| --- | --- | --- | --- |
| Google Analytics 4 | službu a webový datový stream; nechte zapnuté „Rozšířené měření“ včetně změn historie prohlížeče | `G-…` | Přehledy → V reálném čase |
| Google Ads | dvě konverze typu Web: odeslaný formulář a klik na telefon | `AW-…` a štítek každé konverze | Cíle → Konverze |
| Meta | pixel (datovou sadu) ve Správci událostí a ověření domény | ID pixelu, ověřovací kód | Správce událostí → Testovat události |
| TikTok | webový pixel v Events Manageru | ID pixelu | Test Events |
| Sklik | retargetingový kód a konverzi | čísla `rtgId` a `id` z vygenerovaného kódu | Sklik → Nástroje |

V GA4 označte událost `generate_lead` jako klíčovou. Google Ads nenastavujte zároveň přes import z GA4 a přes štítek, konverze by se počítala dvakrát.

### Conversions API (Meta)

Část prohlížečů pixel blokuje, proto web umí poptávku nahlásit i ze serveru. Ve Správci událostí vytvořte přístupový token a uložte ho
na server jako `META_CAPI_TOKEN`. Do administrace ani do kódu nepatří. Při zkoušení doplňte `META_TEST_EVENT_CODE` a potom ho smažte.
Poptávka má v prohlížeči i na serveru stejné ID, takže ji Meta počítá jednou. E-mail a telefon odcházejí jen jako otisk SHA-256
a jen při souhlasu s reklamou.

## Co se měří

| Co návštěvník udělá | GA4 | Google Ads | Meta | TikTok | Sklik |
| --- | --- | --- | --- | --- | --- |
| otevře stránku | page_view | page_view | PageView | page | retargeting |
| prohlédne nemovitost | view_item | view_item | ViewContent | ViewContent | retargeting (adresa stránky) |
| hledá v nabídce | search | | Search | Search | |
| odešle formulář | generate_lead | konverze | Lead | SubmitForm | konverze |
| klikne na telefon | phone_click | konverze | Contact | Contact | |
| klikne na e-mail | email_click | | Contact | Contact | |
| spustí video / 3D prohlídku | listing_video_play / tour_open | | VideoPlay / TourOpen | | |

GA4 potřebuje souhlas se statistikou, ostatní souhlas s reklamou, Tag Manager oba. Administrace se neměří.
U každé poptávky je v administraci vidět „Odkud přišel“. Do odkazů v reklamách proto dávejte
`?utm_source=facebook&utm_medium=cpc&utm_campaign=nazev-kampane`.

## Katalogy pro retargeting

- Meta: `https://www.lumaxreality.cz/feeds/meta-nemovitosti.xml` (Commerce Manager → katalog typu nemovitosti → datový zdroj z adresy, stahovat denně; ke katalogu připojte pixel)
- Google Ads: `https://www.lumaxreality.cz/feeds/google-remarketing.csv` (Firemní údaje → zdroj dynamických reklam → Nemovitosti)

V katalogu jsou jen volné nabídky s veřejnou cenou a fotkou. ID je číslo nabídky, stejné jako v událostech. Fotky se převádějí na JPG,
protože WebP služby neberou. Poloha v katalogu Meta je přibližná. PSČ web neeviduje, takže v katalogu chybí; pokud ho Meta při nahrání vyžádá, je potřeba
ho doplnit do inzerátů.

## Publika, která se vyplatí založit hned

Publika se plní až od založení, proto je vytvořte i před první kampaní:

- všichni návštěvníci za 180 dní,
- kdo si prohlédl nemovitost za 30 dní a neodeslal formulář,
- zájemci o Egypt (adresa obsahuje `/egypt`) a zvlášť o Česko (`/cesko`),
- prodávající (adresa obsahuje `/chci-prodat` nebo `/jak-prodavame`) bez odeslaného formuláře,
- ti, kdo formulář odeslali: vyloučit z kampaní na získání poptávky.

Meta může reklamy na bydlení v některých zemích řadit do zvláštní kategorie s omezeným cílením. Ověřte to při zakládání kampaně.

## Pro vývojáře

`src/lib/tracking.ts` nastavení a souhlas, `src/lib/track.ts` jednotlivé služby v prohlížeči, `src/lib/meta-capi.ts` server,
`src/lib/ads-feeds.ts` katalogy, `src/components/Measure.tsx` lišta. ID jdou zadat i proměnnými `TRACKING_GA4`, `TRACKING_GADS`,
`TRACKING_GADSLEAD`, `TRACKING_GADSCALL`, `TRACKING_META`, `TRACKING_TIKTOK`, `TRACKING_SKLIKRTG`, `TRACKING_SKLIKCONV`, `TRACKING_GTM`;
platí, dokud se nastavení neuloží v administraci.
