# Napojení na Poski REAL

Web umí s Poski REAL pracovat oběma směry. Každý makléř si může vybrat, kde bude s nabídkou pracovat.

## 1. Z Poski REAL na web (makléř pracuje v Poski)

- Web si stahuje export z Poski REAL („Export na vlastní web“, XML). Nabídky z Poski se na webu objeví samy, včetně fotek, ceny, adresy, parametrů, makléře a stavu (volné, rezervováno, prodáno).
- Texty, cenu, fotky a stav takové nabídky makléř mění v Poski. Při dalším načtení se změny přepíšou na web.
- V administraci webu u nabídky z Poski dál funguje vše interní: obchod, provize, očekávaná provize, náklady, doklady, prohlídky, štítek „Český majitel“, doporučená nabídka a feedy (Property Finder, XML feed).
- Na Sreality a iDNES takovou nabídku posílá Poski. Web ji tam neposílá, aby nebyla dvakrát.
- Nabídka, která z exportu zmizí, se na webu přepne do archivu. Prodané zůstávají v Realizováno.
- Při prvním načtení se stávající inzeráty spárují podle čísla zakázky a názvu (dnešní web běží na Poski, čísla sedí), takže nevzniknou duplicity.
- Tlačítko „Převzít do správy na webu“ u nabídky zastaví přepisování z Poski. „Vrátit do správy v Poski“ ho zase zapne.

Načítání:
- ručně tlačítkem **Načíst z Poski REAL** na přehledu inzerátů (jen majitel kanceláře);
- automaticky: plánovač (Render Cron Job, cron-job.org…) volá `GET https://<web>/poski/sync` s hlavičkou `Authorization: Bearer <POSKI_SYNC_TOKEN>`, např. každých 15–60 minut.

## 2. Z webu do Poski REAL (makléř pracuje na webu, ale chce nabídku mít i v Poski)

- V editoru inzerátu je mezi portály **Poski REAL**. Zaškrtnutý aktivní inzerát se při uložení zkopíruje do Poski i s fotkami (převedené do JPG, max. 30). Změny se posílají znovu, stažení z webu ho stáhne i z Poski.
- Na stejný portál (Sreality, iDNES) posílejte inzerát buď z webu, nebo z Poski, ne z obou.

## Co je potřeba od Poski (podpora@poski.com)

Napište podpoře, že chcete pro LUMAX Reality (účet realitydlabola):

1. **Export na vlastní web – XML** (od 250 Kč měsíčně podle četnosti). Dostanete odkaz typu `…/export/xml/GetAll.php?id=…&pwdhash=…`. Ten patří do `POSKI_FEED_URL`.
2. **Pravidelný import přes API (import v1)**, jen pokud chcete posílat nabídky z webu do Poski. Dostanete adresu rozhraní, ID klienta, heslo a importní klíč: `POSKI_IMPORT_URL`, `POSKI_CLIENT_ID`, `POSKI_PASSWORD`, `POSKI_SOFTWARE_KEY`.
3. Případně přístup k testovacímu rozhraní, abychom to vyzkoušeli bez zásahu do ostrých dat.

Poski uvádí, že metody XML skončí koncem roku 2027 a nástupcem je rozhraní OpenAPI (JSON). Až Poski zveřejní jeho úplnou specifikaci, přepojí se načítání na něj. Zbytek webu se tím nemění.

Dokud údaje nejsou vyplněné, běží obě části ve zkušebním režimu. V administraci je u každého inzerátu vidět, co přesně by se do Poski odeslalo.

Dokumentace Poski: https://export.poskireal.cz/api/export/klient/, https://export.poskireal.cz/api/export/xml/, https://export-test.poskireal.cz/import/v1/
