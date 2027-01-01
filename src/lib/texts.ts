import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { db } from "./db";

/* Texts and photos of the public pages the office may change in Administrace → Web → Texty a fotky.
   The original stands here; only what differs is stored (site_content, key "texts"). An emptied field returns to the original.
   Markup in the texts: *gold*, **bold**, [link](address) — drawn by components/Rich.tsx. */

export type TextField = { key: string; label: string; kind: "line" | "text" | "list" | "photo"; text: string; max: number };
export type TextPage = { key: string; name: string; path: string; fields: TextField[] };

const line = (key: string, label: string, text: string, max = 160): TextField => ({ key, label, kind: "line", text, max });
const text = (key: string, label: string, t: string, max = 1500): TextField => ({ key, label, kind: "text", text: t, max });
const list = (key: string, label: string, items: string[]): TextField => ({ key, label, kind: "list", text: items.join("\n"), max: 1500 });
const photo = (key: string, label: string, url: string): TextField => ({ key, label, kind: "photo", text: url, max: 300 });
/** Numbered pairs "heading + text" under <key>.1, <key>.2 … */
const pairs = (key: string, label: string, rows: [string, string][]): TextField[] =>
  rows.flatMap(([h, p], i) => [line(`${key}.${i + 1}.h`, `${label} ${i + 1}: nadpis`, h, 100), text(`${key}.${i + 1}.p`, `${label} ${i + 1}: text`, p, 700)]);
const seo = (path: string, title: string, description: string): TextField[] => [
  line(`seo:${path}:title`, "Titulek ve vyhledávači", title, 90),
  text(`seo:${path}:description`, "Popis ve vyhledávači", description, 320),
];

const SERVICES: [string, string, string, string][] = [
  ["prodej", "Prodej nemovitosti", "Postaráme se o vše od první schůzky přes inzerci a osobní prohlídky až po podpis smluv a zaplacení kupní ceny.", "Obvyklou cenu ve vaší lokalitě zjistíme z cenových map a najdeme přednosti, které mohou cenu zvýšit. Nemovitost nabídneme i investorům, se kterými spolupracujeme, a pokud to dává smysl, zajistíme prodej v aukci."],
  ["pronajem", "Pronájem nemovitosti", "Zájemce o pronájem osobně prověříme, abyste měli větší jistotu včasného placení i slušného zacházení s nemovitostí.", "Na jednu nabídku se často ozve spousta lidí a prohlídek může být nespočet. Vybereme za vás vhodné zájemce, zorganizujeme prohlídky a připravíme smlouvy k podpisu."],
  ["smlouvy", "Smlouvy a právní služby", "Dobře připravená smlouva je základ každého obchodu. Proto na ní spolupracujeme s advokáty.", "Připravíme smlouvy zprostředkovatelské, rezervační i kupní a předávací protokoly. Pomůžeme i tehdy, když s námi nemovitost neprodáváte ani nekupujete."],
  ["priprava", "Příprava nemovitosti", "Přijít s fotoaparátem a udělat pár fotek dnes nestačí. Nemovitost připravíme tak, aby se prodala za co nejlepší cenu.", "Zajistíme vystěhování, úklid a home staging, profesionální fotografie a video nebo 3D prohlídku v systému Matterport."],
  ["inzerce", "Inzerce", "Inzerujeme na více než 30 realitních serverech včetně Sreality a Reality iDNES. Samotný inzerát ale nestačí.", "Nemovitost dostane vlastní webovou stránku s adresou, kterou můžete sami sdílet třeba na Facebooku. Informaci o ní pošleme i investorům z našich kontaktů."],
  ["financovani", "Financování", "Našli jste vysněné bydlení, ale stojí víc, než máte naspořeno? Pomůžeme s financováním, například hypotékou.", "Spolupracujeme s finančními poradci, kteří sledují aktuální situaci na trhu a představí vám dostupné možnosti."],
  ["odhad", "Odhad nemovitosti", "Cenu posoudíme podle znalosti místního trhu, aktuálních trendů a poptávky.", "Dostanete realistický odhad, díky kterému nemovitost nenadhodnotíte ani nepodhodnotíte."],
  ["vykup", "Výkup nemovitostí", "Spolupracujeme s investory, kteří nemovitosti vykupují a pomáhají řešit exekuce a insolvence.", "Pokud jste se dostali do tíživé situace, ozvěte se nám. Projdeme s vámi, jaké máte možnosti."],
];

export const TEXT_PAGES: TextPage[] = [
  {
    key: "uvod",
    name: "Úvodní stránka",
    path: "/",
    fields: [
      line("home.title", "Hlavní nadpis", "Maximum *pro váš domov*", 60),
      photo("home.photo.cz", "Fotka Česko", "/photos/hero-cz.webp"),
      photo("home.photo.eg", "Fotka Egypt", "/photos/hero-eg.webp"),
      line("home.new", "Nadpis nabídek", "Nejnovější nabídky"),
      line("home.markets", "Nadpis trhů", "Kde prodáváme"),
      photo("home.tile.cz", "Dlaždice Česko", "/photos/cesko-obec.webp"),
      photo("home.tile.eg", "Dlaždice Egypt", "/photos/egypt.webp"),
      line("home.sell.h", "Prodáváte: nadpis", "Prodáváte? *Postaráme se o všechno.*"),
      text(
        "home.sell.p",
        "Prodáváte: text",
        "Od prvního setkání po předání klíčů. Nemovitost připravíme, nafotíme a natočíme vlastním týmem, naceníme ji podle skutečného trhu a vedeme celý obchod až k podpisu. Spolupracujeme s [PPS advokáti Hradec Králové](https://www.ppsadvokati.cz/tym/frantisek-divisek) a [Iv Production](https://www.ivproduction.cz/).",
      ),
      list("home.sell.list", "Prodáváte: seznam", [
        "Profesionální fotografie a video",
        "Letecké záběry dronem",
        "Home staging",
        "Půdorysy a virtuální prohlídka",
        "Kampaň na sociálních sítích",
        "Inzerce na všech hlavních portálech",
        "Právní servis ověřených advokátů",
        "Financování s hypotečními poradci",
      ]),
      line("home.about.h", "O nás: nadpis", "Vaše nemovitost v profesionálních rukou"),
      text(
        "home.about.lead",
        "O nás: úvod",
        "Jsme LUMAX Reality, realitní kancelář z Jaroměře, která působí především v Královéhradeckém kraji. Náš tým tvoří makléři, kteří spojují znalost místního prostředí, zkušenosti z trhu a osobní přístup ke každému klientovi.",
      ),
      text(
        "home.about.p",
        "O nás: text",
        "Dáváme přednost kvalitě před kvantitou. Každé nemovitosti věnujeme maximální péči a individuální prezentaci, aby mezi ostatními nabídkami vynikla. Klient u nás dostane **kompletní realitní servis od A do Z**, od první schůzky a stanovení ceny přes podpis smluv až po předání nemovitosti.",
      ),
      ...pairs("home.pillar", "Přednost", [
        ["Znalost regionu", "Trh dobře známe hlavně v okolí Jaroměře, Dvora Králové nad Labem, Hradce Králové, Náchoda a Trutnova. Umíme proto odhadnout potenciál nemovitosti a zvolit správnou prodejní strategii."],
        ["Vlastní marketingový tým", "Profesionální fotografie, videoprohlídky, záběry z dronu, home staging, půdorysy, cílená reklama na sociálních sítích a prezentace na hlavních realitních portálech."],
        ["Prověření partneři", "Spolupracujeme s prověřenými advokáty, finančními poradci a dalšími odborníky, aby byl obchod bezpečný a hladký."],
        ["Egypt", "Apartmány a vily u Rudého moře ukážeme osobně i na videu, vysvětlíme celý postup koupě a zajistíme právní kontrolu."],
      ]),
      ...seo(
        "/",
        "Realitní kancelář LUMAX Reality | Česko a Egypt",
        "Prodej a pronájem nemovitostí v Královéhradeckém kraji a v Egyptě. Profesionální foto, video a kompletní servis od prvního setkání po předání klíčů.",
      ),
    ],
  },
  {
    key: "nabidka",
    name: "Nabídka a „Buďte první“",
    path: "/nabidka",
    fields: [
      line("buyer.h", "Buďte první: nadpis", "Buďte první. *Řekněte nám, co hledáte.*"),
      text("buyer.p", "Buďte první: text", "Napište co a kde. Jakmile taková nemovitost přibude do nabídky, dáme vám vědět e-mailem.", 500),
      line("buyer.note", "Buďte první: poznámka", "Je to zdarma a k ničemu vás to nezavazuje."),
      ...seo("/nabidka", "Nemovitosti na prodej a k pronájmu", "Aktuální nabídka LUMAX Reality: domy, byty, pozemky a komerční prostory v České republice, apartmány a vily u Rudého moře v Egyptě."),
    ],
  },
  {
    key: "cesko",
    name: "Česká republika",
    path: "/cesko",
    fields: [
      photo("cesko.photo", "Velká fotka", "/photos/cesko.webp"),
      line("cesko.h", "Hlavní nadpis", "Bydlení v České republice"),
      text("cesko.p", "Úvodní text", "Rodinné domy, byty, pozemky i komerční prostory. Nejvíc jich máme v Královéhradeckém kraji, kde jsme doma a kde trh známe nejlépe. Prodej i pronájem, ceny v korunách."),
      line("cesko.film", "Nadpis nad videem", "Jak vypadá naše prezentace"),
      line("cesko.steps", "Nadpis postupu", "Jak koupě v České republice probíhá"),
      ...pairs("cesko.step", "Krok", [
        ["Výběr", "Vyberete si z nabídky, nebo nám řeknete, co a kde hledáte. Ozveme se, když se taková nemovitost objeví."],
        ["Prohlídka", "Nemovitost si projdete s makléřem na místě a dostanete odpovědi na stav domu, provozní náklady i okolí."],
        ["Rezervace a prověření", "Nemovitost vám zarezervujeme a zkontrolujeme katastr, vlastnictví a případná omezení."],
        ["Financování a smlouvy", "S hypotékou pomůže finanční poradce. Kupní smlouvu a úschovu peněz zajistí ověřený advokát."],
        ["Předání", "Po zápisu do katastru převezmete klíče. Sepíšeme předávací protokol i stavy měřidel."],
      ]),
      ...seo("/cesko", "Domy, byty a pozemky v České republice", "Domy, byty, pozemky a komerční prostory na prodej i k pronájmu, nejvíc v Královéhradeckém kraji. Prohlídky, prověření i smlouvy zajistí LUMAX Reality."),
    ],
  },
  {
    key: "egypt",
    name: "Egypt",
    path: "/egypt",
    fields: [
      photo("egypt.photo", "Velká fotka", "/photos/egypt-promenada.webp"),
      line("egypt.h", "Hlavní nadpis", "Bydlení u Rudého moře"),
      text("egypt.p", "Úvodní text", "Hurghada, Sahl Hasheesh a El Gouna. Apartmány a vily, které jsme viděli na vlastní oči, s cenou v eurech a s celým postupem koupě vysvětleným česky."),
      line("egypt.film", "Nadpis nad videem", "LUMAX v Egyptě"),
      line("egypt.steps", "Nadpis postupu", "Jak koupě v Egyptě probíhá"),
      ...pairs("egypt.step", "Krok", [
        ["Výběr na dálku", "Pošleme vám nabídky podle rozpočtu, video z nemovitosti i z okolí a odpovíme na všechno česky."],
        ["Prohlídka", "Nemovitosti si projdete s námi na místě, nebo online přes videohovor, pokud zatím neletíte."],
        ["Rezervace a prověření", "Po výběru nemovitost rezervujete a ověřený advokát zkontroluje developera, vlastnictví i smlouvu."],
        ["Kupní smlouva a platba", "Smlouvu dostanete předem k přečtení. Platí se v EUR, platební podmínky určuje developer nebo prodávající."],
        ["Předání", "Převezmete klíče a se vším, co bude potřeba dál, vám poradíme."],
      ]),
      ...seo("/egypt", "Apartmány a vily na prodej v Egyptě", "Apartmány a vily u Rudého moře v Hurghadě a Sahl Hasheesh. Výběr na dálku, prohlídka na místě nebo online a celý proces koupě v češtině."),
    ],
  },
  {
    key: "chci-prodat",
    name: "Chci prodat",
    path: "/chci-prodat",
    fields: [
      photo("sell.photo", "Velká fotka", "/photos/chci-prodat.webp"),
      line("sell.h", "Hlavní nadpis", "Prodejte s klidem. Zbytek je na nás."),
      line("sell.steps", "Nadpis postupu", "Jak prodej probíhá"),
      ...pairs("sell.step", "Krok", [
        ["Schůzka a odhad ceny", "Přijedeme, nemovitost projdeme a podle prodaných nemovitostí v okolí navrhneme reálnou cenu."],
        ["Příprava", "Prověříme dokumenty a katastr, doporučíme drobné úpravy, případně home staging."],
        ["Foto, video, dron", "Nemovitost nafotí a natočí náš vlastní tým. Připravíme půdorysy a podle potřeby virtuální prohlídku."],
        ["Inzerce", "Inzerát zveřejníme na webu, na Sreality, iDNES a dalších portálech a spustíme kampaň na sociálních sítích."],
        ["Prohlídky a vyjednávání", "Zájemce prověříme, prohlídky vedeme my a o každé nabídce víte hned."],
        ["Smlouvy a předání", "Kupní smlouvu, úschovu i návrh na vklad zajistí ověřený advokát. Předání nemovitosti sepíšeme s vámi."],
      ]),
      line("sell.get", "Nadpis seznamu", "S čím můžete počítat"),
      list("sell.list", "Seznam", ["Odhad ceny zdarma a nezávazně", "Vlastní fotograf a kameraman", "Ověření advokáti a hypoteční poradci", "Jeden makléř od začátku do konce"]),
      line("sell.form.h", "Formulář: nadpis", "Odhad ceny zdarma"),
      text("sell.form.p", "Formulář: text", "Napište nám pár údajů o nemovitosti. Ozveme se a domluvíme schůzku.", 400),
      ...seo("/chci-prodat", "Prodej nemovitosti a odhad ceny zdarma", "Chcete prodat nebo pronajmout nemovitost? Odhadneme cenu zdarma, připravíme profesionální foto a video a postaráme se o inzerci, prohlídky i smlouvy."),
    ],
  },
  {
    key: "jak-prodavame",
    name: "Jak prodáváme",
    path: "/jak-prodavame",
    fields: [
      photo("how.photo", "Velká fotka", "/photos/jak-prodavame.webp"),
      line("how.h", "Hlavní nadpis", "Jak prodáváme nemovitosti"),
      text("how.p", "Úvodní text", "Prodej nestojí na inzerátu, ale na přípravě. Nemovitost připravíme, nafotíme a natočíme vlastním týmem a ukážeme ji lidem, kteří ji opravdu hledají."),
      line("how.get", "Nadpis přehledu", "Co dostane každá nemovitost"),
      ...pairs("how.craft", "Bod", [
        ["Fotografie", "Upravené fotky v denním světle, interiér i okolí."],
        ["Video a reels", "Prohlídka na videu a krátká videa pro Instagram, Facebook a TikTok."],
        ["Dron", "Letecké záběry domu, pozemku a okolí."],
        ["Home staging", "Úpravy interiéru, aby nemovitost zaujala na fotkách i naživo."],
        ["Půdorysy a 3D prohlídka", "Zájemce ví, co ho čeká, ještě než přijede."],
        ["Portály a kampaně", "Sreality, iDNES Reality a další portály plus placená reklama na sociálních sítích."],
      ]),
      line("how.end.h", "Závěr: nadpis", "Prodáváte? *Začněme odhadem ceny.*"),
      text("how.end.p", "Závěr: text", "Přijedeme, nemovitost projdeme a navrhneme cenu i postup prodeje. Zdarma a nezávazně.", 500),
      ...seo("/jak-prodavame", "Jak prodáváme nemovitosti", "Jak LUMAX Reality připravuje, natáčí a prodává nemovitosti: postup krok za krokem, vlastní fotky, video i záběry z dronu a ukázky hotových prezentací."),
    ],
  },
  {
    key: "sluzby",
    name: "Služby",
    path: "/sluzby",
    fields: [
      line("svc.h", "Hlavní nadpis", "Služby"),
      text("svc.p", "Úvodní text", "Kromě prodeje a pronájmu vám pomůžeme se vším, co je při prodeji nebo koupi nemovitosti potřeba.", 500),
      ...SERVICES.flatMap(([k, h, lead, p]) => [
        line(`svc.${k}.h`, `${h}: nadpis`, h, 80),
        photo(`svc.${k}.photo`, `${h}: fotka`, `/photos/sluzby/${k}.webp`),
        text(`svc.${k}.lead`, `${h}: hlavní věta`, lead, 500),
        text(`svc.${k}.p`, `${h}: text`, p, 1000),
      ]),
      line("svc.ask.h", "Poslední karta: nadpis", "Nevíte, co z toho potřebujete?"),
      text("svc.ask.p", "Poslední karta: text", "Zavolejte nebo napište. Projdeme vaši situaci a řekneme vám, čím začít.", 500),
      ...seo("/sluzby", "Realitní služby od odhadu po předání", "Prodej, pronájem a výkup nemovitostí, odhad ceny, smluvní dokumentace, příprava a focení, inzerce na více než 30 portálech a pomoc s financováním."),
    ],
  },
  {
    key: "realizovano",
    name: "Realizováno",
    path: "/realizovano",
    fields: [
      line("done.h", "Hlavní nadpis", "Realizované obchody"),
      text("done.p", "Úvodní text", "Nemovitosti, které už mají nové majitele nebo nájemníky.", 500),
      ...seo("/realizovano", "Prodané a pronajaté nemovitosti", "Nemovitosti, které LUMAX Reality prodala nebo pronajala, na jedné mapě a s fotkami."),
    ],
  },
  {
    key: "o-nas",
    name: "O nás",
    path: "/o-nas",
    fields: [
      line("about.h", "Hlavní nadpis", "O nás", 80),
      text(
        "about.p",
        "Úvodní text",
        "Jsme LUMAX Reality, realitní kancelář z Jaroměře, která působí především v Královéhradeckém kraji a v Egyptě u Rudého moře. Náš tým tvoří makléři, kteří spojují znalost místního prostředí, zkušenosti z trhu a osobní přístup ke každému klientovi.",
      ),
      text(
        "about.more",
        "Druhý odstavec",
        "Dáváme přednost kvalitě před kvantitou. Každé nemovitosti věnujeme maximální péči a individuální prezentaci, aby mezi ostatními nabídkami vynikla. Klient u nás dostane **kompletní realitní servis od A do Z**, od první schůzky a stanovení ceny přes podpis smluv až po předání nemovitosti.",
      ),
      line("about.team", "Nadpis týmu", "Náš tým"),
      line("about.map", "Nadpis mapy", "Kde nás najdete"),
      line("about.map.note", "Poznámka u mapy", "Po domluvě přijedeme i k vám."),
      ...seo("/o-nas", "O nás: realitní kancelář z Jaroměře", "LUMAX Reality je realitní kancelář z Jaroměře. Poznejte náš tým, podívejte se, kde nás najdete, a přečtěte si, co o nás říkají klienti."),
    ],
  },
  {
    key: "paticka",
    name: "Patička a recenze",
    path: "/#recenze",
    fields: [
      text("footer.p", "Text v patičce", "Maximum pro váš domov. Prodej a pronájem nemovitostí ve Východních Čechách a v Egyptě.", 300),
      line("reviews.h", "Nadpis recenzí", "Co o nás říkají klienti"),
    ],
  },
];

const FIELDS = new Map(TEXT_PAGES.flatMap((p) => p.fields.map((f) => [f.key, f] as const)));
export const textPage = (key: string) => TEXT_PAGES.find((p) => p.key === key) ?? null;

export const overrides = cache((): Record<string, string> => {
  const r = db().prepare("SELECT value FROM site_content WHERE key = 'texts'").get() as { value: string } | undefined;
  if (!r) return {};
  try {
    const all = JSON.parse(r.value) as Record<string, string>;
    return Object.fromEntries(Object.entries(all).filter(([k, v]) => FIELDS.has(k) && typeof v === "string"));
  } catch {
    return {};
  }
});
export function saveOverrides(all: Record<string, string>) {
  db()
    .prepare("INSERT INTO site_content (key, value, updated_at) VALUES ('texts', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .run(JSON.stringify(all));
}

/** One-letter prepositions stay with the next word at the end of a line. */
const tie = (s: string) => s.replace(/(?<=^|[\s(*])([aikosuvzAIKOSUVZ]) (?=\S)/gm, "$1\u00a0");

/** The text as it should appear now. */
export function t(key: string): string {
  const f = FIELDS.get(key);
  if (!f) throw new Error(`Unknown text: ${key}`);
  return tie(overrides()[key] ?? f.text);
}
/** Without the markup, for places that take plain text only. */
export const plainText = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*+/g, "");
export const tList = (key: string) => t(key).split("\n").map((s) => s.trim()).filter(Boolean);
/** Pairs saved under <key>.1.h, <key>.1.p … */
export function tPairs(key: string): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 1; FIELDS.has(`${key}.${i}.h`); i++) out.push([t(`${key}.${i}.h`), t(`${key}.${i}.p`)]);
  return out;
}
/** A photo with its description; the original description does not fit a picture the office has put in its place. */
export function tPhoto(key: string, alt = ""): { src: string; alt: string } {
  const own = overrides()[key];
  return own ? { src: own, alt: "" } : { src: t(key), alt };
}

/** Search title and description as edited, and a mark that changes with them, so share previews are drawn anew. */
export function seoOf(path: string): { title?: string; description?: string; mark?: string } {
  if (!FIELDS.has(`seo:${path}:title`)) return {};
  const o = overrides();
  const page = TEXT_PAGES.find((p) => p.path === path);
  const own = page?.fields.flatMap((f) => (o[f.key] ? [f.key + o[f.key]] : [])) ?? [];
  return {
    title: o[`seo:${path}:title`],
    description: o[`seo:${path}:description`],
    mark: own.length ? createHash("sha1").update(own.join("\n")).digest("hex").slice(0, 6) : undefined,
  };
}
