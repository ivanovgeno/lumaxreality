# LUMAX Reality – web a správa zakázek

Web [lumaxreality.cz](https://www.lumaxreality.cz) s vlastní administrací. Kancelář v něm vede nabídku nemovitostí v Česku a Egyptě a odtud se inzeráty propisují na realitní portály.

## Co umí

- **Veřejný web**: nabídka s filtry (země, typ, cena, volné / rezervované), detail nemovitosti s galerií, videem, 3D prohlídkou Matterport a půdorysy, stránka Realizováno a formuláře poptávek.
- **Inzeráty**: fotky, půdorysy (obrázek i PDF), video (soubor do 2 GB nebo YouTube/Vimeo, na šířku i na výšku) a Matterport. Stav zakázky Volné → Rezervováno → Realizováno.
- **Portály**: export na Sreality, Reality.iDNES, XML feed a Property Finder (Egypt).
- **Makléři**: každý vidí a upravuje jen své zakázky a poptávky. Majitel nastavuje úrovně zkušeností a podíl z provize.
- **Provize a výkon**: obchody s provizí v Kč, € nebo % z ceny, náklady s DPH a doklady, prohlídky a grafy výdělku pro kancelář i pro každého makléře.
- **Doklady a smlouvy**: neveřejné, otevře je jen majitel a makléř dané zakázky.
- **Export pro účetní**: tabulka pro Excel nebo ZIP i s doklady a souhrnem DPH.

## Spuštění

Potřebujete Node.js 22.5 nebo novější (databáze je vestavěný `node:sqlite`).

```bash
npm install
cp .env.example .env.local   # vyplňte hodnoty, viz níže
npm run dev                  # http://localhost:3000
```

Produkční build: `npm run build` a `npm start`.

### Nastavení (`.env.local`)

| Proměnná | K čemu |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Účet majitele, vytvoří se při prvním spuštění. Heslo pak změňte v Můj účet. |
| `ADMIN_SECRET` | Náhodný klíč pro podpis přihlášení (64 hex znaků). |
| `PUBLIC_SITE_URL` | Veřejná adresa webu, používá se v odkazech a feedech. |
| `LUMAX_DATA_DIR` | Složka s databází a nahranými soubory, výchozí `./data`. |
| `SREALITY_*`, `IDNES_*` | Přístupy k importu na portály. Bez nich běží export ve zkušebním režimu. |
| `META_CAPI_TOKEN` | Hlášení poptávek do Mety ze serveru (nepovinné). ID měření se zadávají v Administrace → Web, návod je v [docs/MERENI.md](docs/MERENI.md). |

Soubor `.env.local` se do Gitu nikdy nenahrává.

## Data

Složka `data/` obsahuje jen výchozí nabídku (`seed.json`, `legacy-listings.json`). Databáze, nahrané fotky a videa (`data/uploads`) a doklady (`data/private`) vznikají za běhu a v repozitáři nejsou: zálohujte je zvlášť.

Administrace je na `/admin`.

## Testovací verze zdarma (Render)

1. Na [render.com](https://render.com) se přihlaste přes GitHub.
2. **New → Blueprint**, vyberte repozitář `lumaxreality` a potvrďte. Nastavení si Render vezme ze souboru `render.yaml`.
3. Zadejte `ADMIN_PASSWORD`, heslo pro přihlášení majitele do `/admin`.
4. Po sestavení (asi 3–5 minut) je web na adrese `https://lumax-reality-test.onrender.com` nebo podobné.

Omezení bezplatné verze: po 15 minutách bez návštěvy server usne a první načtení pak trvá asi minutu. Při uspání nebo novém nasazení se databáze a nahrané soubory smažou a vrátí se výchozí nabídka. Testovací kopie je skrytá před vyhledávači (`SITE_NOINDEX=1`).
