/* The outside services the office can connect in Administrace → Propojení. Shared by the server and the browser, no secrets here. */

export type PlatformKey = "sreality" | "idnes" | "poski" | "mail" | "meta";
export type Field = { name: string; label: string; hint?: string; kind: "text" | "number" | "url" | "email"; secret?: boolean; optional?: boolean; sample?: string };
export type Platform = {
  key: PlatformKey;
  name: string;
  group: "portal" | "mail" | "ads";
  about: string;
  /** where the access comes from */
  how: string;
  /** what happens when it is paused */
  pause: string;
  fields: Field[];
  /** the connection can be tried out */
  test: boolean;
};

export const PLATFORMS: Record<PlatformKey, Platform> = {
  sreality: {
    key: "sreality",
    name: "Sreality.cz",
    group: "portal",
    about: "Inzerát se po uložení sám zveřejní, upraví nebo stáhne, i s fotkami.",
    how: "Přístup k importu vydá Sreality kanceláři: napište na info@sreality.cz a vyžádejte si ID klienta, heslo k importu a softwarový klíč.",
    pause: "Nové změny se na Sreality neodesílají. Co už tam je, tam zůstane.",
    fields: [
      { name: "SREALITY_CLIENT_ID", label: "ID klienta", kind: "number", sample: "12345" },
      { name: "SREALITY_PASSWORD", label: "Heslo k importu", kind: "text", secret: true },
      { name: "SREALITY_SOFTWARE_KEY", label: "Softwarový klíč", kind: "text", secret: true },
    ],
    test: true,
  },
  idnes: {
    key: "idnes",
    name: "Reality.iDNES.cz",
    group: "portal",
    about: "Inzerát se po uložení odešle do importu iDNES.",
    how: "Adresu importu, jméno a heslo vydá obchodní oddělení Reality iDNES. Podle jejich popisu importu může být potřeba propojení doladit.",
    pause: "Nové změny se na iDNES neodesílají. Co už tam je, tam zůstane.",
    fields: [
      { name: "IDNES_IMPORT_URL", label: "Adresa importu", kind: "url", sample: "https://…" },
      { name: "IDNES_LOGIN", label: "Přihlašovací jméno", kind: "text" },
      { name: "IDNES_PASSWORD", label: "Heslo", kind: "text", secret: true },
    ],
    test: false,
  },
  poski: {
    key: "poski",
    name: "Poski REAL",
    group: "portal",
    about: "Stahuje nabídky z Poski na web, nebo posílá nabídky z webu do Poski. Stačí vyplnit směr, který chcete.",
    how: "Obojí vydá podpora Poski: podpora@poski.com. Pro stahování pošle odkaz na XML export, pro odesílání přístup k importu verze 1.",
    pause: "Nic se nestahuje ani neodesílá. Nabídky zůstanou, jak jsou.",
    fields: [
      { name: "POSKI_FEED_URL", label: "Z Poski na web: odkaz na XML export", kind: "url", secret: true, optional: true, sample: "https://…/export/xml/GetAll.php?id=…" },
      { name: "POSKI_IMPORT_URL", label: "Z webu do Poski: adresa importu", kind: "url", optional: true, sample: "https://…/import/v1/" },
      { name: "POSKI_CLIENT_ID", label: "ID klienta", kind: "number", optional: true },
      { name: "POSKI_PASSWORD", label: "Heslo k importu", kind: "text", secret: true, optional: true },
      { name: "POSKI_SOFTWARE_KEY", label: "Importní klíč", kind: "text", secret: true, optional: true },
    ],
    test: true,
  },
  mail: {
    key: "mail",
    name: "Odesílání e-mailů (Resend)",
    group: "mail",
    about: "Poptávka z webu přijde rovnou na e-mail makléře a zájemci z „Buďte první“ dostávají nové nabídky.",
    how: "Založte účet na resend.com, ověřte tam doménu lumaxreality.cz a v části API Keys vytvořte klíč.",
    pause: "Web nic neodesílá. Poptávky najdete dál v administraci.",
    fields: [
      { name: "RESEND_API_KEY", label: "Klíč API", kind: "text", secret: true, sample: "re_…" },
      { name: "MAIL_FROM", label: "Odesílatel", kind: "text", sample: "LUMAX Reality <web@lumaxreality.cz>", hint: "Adresa musí být na doméně ověřené v Resend." },
      { name: "MAIL_REPLY_TO", label: "Odpovědi posílat na", kind: "email", optional: true, sample: "info@lumaxreality.cz" },
    ],
    test: true,
  },
  meta: {
    key: "meta",
    name: "Meta: hlášení poptávek ze serveru",
    group: "ads",
    about: "Doplňuje Meta Pixel. Facebook a Instagram se dozví o poptávce i tehdy, když prohlížeč pixel zablokuje. Jen se souhlasem návštěvníka.",
    how: "Přístupový token vytvoříte ve Správci událostí → Nastavení → Conversions API. ID pixelu se vyplňuje níže v Měření a reklamě.",
    pause: "Poptávky se do Mety ze serveru nehlásí. Pixel v prohlížeči běží dál.",
    fields: [
      { name: "META_CAPI_TOKEN", label: "Přístupový token", kind: "text", secret: true },
      { name: "META_TEST_EVENT_CODE", label: "Testovací kód", kind: "text", optional: true, sample: "TEST12345", hint: "Jen při zkoušení. Pak pole zase vyprázdněte." },
    ],
    test: true,
  },
};

export const PLATFORM_KEYS = Object.keys(PLATFORMS) as PlatformKey[];
