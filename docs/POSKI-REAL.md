# Napojení na Poski REAL

Web umí s Poski REAL pracovat oběma směry. Vše se ovládá v **Administrace → Inzeráty → Propojení s Poski REAL** (`/admin/poski`, jen majitel kanceláře). Dokud přístupy nejsou vyplněné, nic se nikam neposílá.

## 1. Z Poski na web (makléř pracuje v Poski)

- Web si stahuje XML export z Poski: texty, cenu, adresu, parametry, fotky, makléře a stav (volné, rezervováno, prodáno).
- Fotky se ukládají na web. Nezměněná fotka se podruhé nestahuje.
- Tyto údaje makléř mění v Poski, další načtení je přepíše. Interní věci (obchod, provize, náklady, doklady, prohlídky, štítek „Český majitel“) zůstávají jen na webu. Video, prohlídku, anglické texty a kraj doplněné na webu prázdná hodnota z Poski nesmaže.
- Na Sreality a iDNES takovou nabídku posílá Poski, web ne.
- Nabídka, která z exportu zmizí, jde na webu do archivu. Prodané zůstávají v Realizováno. Když najednou chybí víc než polovina (a aspoň 5), web nic nestáhne a ohlásí to.
- Při prvním načtení se stávající inzeráty spárují podle čísla a názvu.
- „Převzít do správy na webu“ u inzerátu zastaví přepisování z Poski, „Vrátit do správy v Poski“ ho zapne.

## 2. Z webu do Poski (makléř pracuje na webu)

- U inzerátu zaškrtněte portál **Poski REAL**. Při uložení se nabídka v Poski založí nebo upraví. Fotky se převedou do JPG (max. 30, nejmenší rozměr 480×360) a posílají se jen při změně.
- Makléř se v Poski hledá podle e-mailu, potom podle jména. Když tam není, nabídka se vede na účet kanceláře. Nové makléře web v Poski nezakládá.
- Skrytá ulice se neposílá, ani přesná poloha. Kraj a okres se doplní podle obce. Když se to nepovede, inzerát ohlásí, co chybí.
- Stažení z webu nabídku v Poski jen vypne, nic se tam nemaže. Prodaná se označí jako prodaná.
- Inzeráty se do Poski posílají na 90 dní a po 60 dnech se samy obnoví. Neúspěšné odeslání se zkouší znovu.
- Inzerát poslaný z webu se z exportu nevrátí podruhé.
- Sreality a iDNES zapínejte buď na webu, nebo v Poski, ne na obou místech.

Stejným přístupem se stahují **poptávky z portálů** (do Administrace → Poptávky) a **počty zobrazení** (u inzerátu).

## 3. Kdy to běží

- Samo každých 60 minut, dokud je server zapnutý (`POSKI_SYNC_MINUTES`, 0 = vypnuto, nejméně 5). U načítání nabídek se automatika zapne až po prvním ručním načtení.
- Testovací Render zdarma se uspává a maže data, proto se tam na automatiku nedá spolehnout. Na ostrém webu buď server, který běží pořád, nebo plánovač: `GET https://<web>/poski/sync` s hlavičkou `Authorization: Bearer <POSKI_SYNC_TOKEN>`.

## 4. Co získat od Poski (podpora@poski.com)

| Co | Kam na server |
| --- | --- |
| XML export na vlastní web, odkaz `…/export/xml/GetAll.php?id=…&pwdhash=…` | `POSKI_FEED_URL` |
| Import v1: adresa rozhraní | `POSKI_IMPORT_URL` |
| Import v1: ID klienta | `POSKI_CLIENT_ID` |
| Import v1: heslo (stačí i jeho MD5 otisk) | `POSKI_PASSWORD` |
| Import v1: importní klíč | `POSKI_SOFTWARE_KEY` |

Přístupy patří jen do proměnných serveru, nikdy do kódu, e-mailu ani chatu. Nejdřív si řekněte o testovací přístup.

Ceny exportu podle Poski (prosinec 2026): obnova 1× denně 250 Kč, 2× denně 400 Kč, každou hodinu 500 Kč, častěji 1 000 Kč měsíčně. Cenu importu potvrdí podpora.

## 5. První spuštění

1. Vyplňte proměnné a restartujte server.
2. `/admin/poski` → **Vyzkoušet spojení**. Nic nemění, jen řekne, kolik nabídek se spáruje a kolik by přibylo.
3. **Načíst nabídky**. Až potom posílejte inzeráty z webu, jinak by web mohl v Poski založit nabídku, která tam už je (web to pozná a odmítne).
4. U jednoho inzerátu zaškrtněte Poski REAL, uložte ho a zkontrolujte ho v Poski.

## 6. Nové rozhraní API v2

Poski uvádí, že metody XML skončí na konci roku 2027. Nástupcem je OpenAPI (JSON), klíč si kancelář vytvoří sama: Nastavení → Integrace → API propojení dat. Úplná specifikace je jen v tomto průvodci (odkaz „HTML specifikace API“), veřejně není. Web na něj zatím napojený není. Až ji dostaneme, přepojí se načítání a zbytek zůstane.

Dokumentace: https://export.poskireal.cz/api/export/xml/, https://export-test.poskireal.cz/import/v1/, https://export.poskireal.cz/api/export/openapi/, https://napovedy.poskireal.cz/integrace/api-pristupove-klice
