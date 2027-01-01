import { currentUser, isOwner } from "@/lib/auth";
import { STATUSES } from "@/lib/codebook";
import { allLeads } from "@/lib/leads";
import { allListings } from "@/lib/listings";
import { overrides, plainText, TEXT_PAGES } from "@/lib/texts";
import { allUsers } from "@/lib/users";
import { ROLES } from "@/lib/roles";
import { PLATFORMS, PLATFORM_KEYS } from "@/lib/platforms";

export const dynamic = "force-dynamic";

type Hit = { group: string; title: string; note?: string; href: string };

/** Places in the administration and the words people look for them by. */
const PLACES: { title: string; words: string; href: string; owner?: boolean }[] = [
  { title: "Nový inzerát", words: "pridat zalozit nemovitost nabidka", href: "/admin/inzeraty/novy" },
  { title: "Zapsat obchod", words: "provize prodej novy", href: "/admin/obchody/novy" },
  { title: "Můj účet", words: "profil heslo fotka dvoufazove overeni", href: "/admin/ucet" },
  { title: "Hlídací psi", words: "zajemci kupujici budte prvni", href: "/admin/poptavky#hlidaci-psi", owner: true },
  { title: "Náklady", words: "faktura doklad rezie dph", href: "/admin/vykon#naklady-h" },
  { title: "Přidat makléře", words: "novy ucet clovek zamestnanec", href: "/admin/makleri/novy", owner: true },
  { title: "Hlavní účty: majitel a admin", words: "role prava pristup heslo prihlaseni", href: "/admin/makleri#hlavni-h", owner: true },
  { title: "Úrovně a podíly z provize", words: "procenta makler", href: "/admin/makleri#urovne-h", owner: true },
  { title: "Kontakty kanceláře", words: "telefon email adresa facebook instagram tiktok mapa", href: "/admin/web#kontakty", owner: true },
  { title: "Náš tým na webu", words: "team lide makleri poradi fotky kontakty", href: "/admin/makleri#lide", owner: true },
  { title: "Společná fotka týmu", words: "team", href: "/admin/makleri#tym", owner: true },
  { title: "Recenze", words: "google hodnoceni", href: "/admin/web#recenze", owner: true },
  { title: "Čísla o kanceláři", words: "statistiky", href: "/admin/web#cisla", owner: true },
  { title: "Ukázky videí", words: "reels reelsy instagram tiktok", href: "/admin/web#videa", owner: true },
  { title: "Hypoteční kalkulačka", words: "sazba hypoteka uver", href: "/admin/web#hypoteka", owner: true },
  { title: "Příklad prodeje", words: "pribeh pred po", href: "/admin/web#pribeh", owner: true },
  { title: "Měření a reklama", words: "analytics pixel meta google ads sklik cookies retargeting", href: "/admin/web#mereni", owner: true },
  { title: "Texty a fotky na webu", words: "nadpis popis stranka seo", href: "/admin/web/texty", owner: true },
  { title: "XML feed pro další portál", words: "export partner bezrealitky", href: "/admin/propojeni#dalsi", owner: true },
  { title: "Záznam změn", words: "historie kdo prihlaseni", href: "/admin/zaznam", owner: true },
];

const flat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return Response.json({ error: "Přihlaste se znovu." }, { status: 401 });
  const owner = isOwner(me);
  const words = flat(new URL(req.url).searchParams.get("q") ?? "").slice(0, 80).split(/\s+/).filter(Boolean);
  if (!words.length) return Response.json([]);
  const digits = words.join("").replace(/\D/g, "");
  const has = (...parts: (string | null | undefined)[]) => {
    const s = flat(parts.filter(Boolean).join(" "));
    return words.every((w) => s.includes(w));
  };
  // a phone number is found however it is spaced
  const phone = (p: string | null | undefined) => digits.length >= 4 && !!p && p.replace(/\D/g, "").includes(digits);

  const hits: Hit[] = [];
  const add = (group: string, max: number, items: Hit[]) => hits.push(...items.slice(0, max).map((h) => ({ ...h, group })));

  add("Kde to najdu", 5, PLACES.filter((p) => (owner || !p.owner) && has(p.title, p.words)).map((p) => ({ group: "", title: p.title, href: p.href })));
  if (owner)
    add(
      "Propojení",
      3,
      PLATFORM_KEYS.filter((k) => has(PLATFORMS[k].name, PLATFORMS[k].fields.map((f) => f.label).join(" "), "propojeni napojeni")).map((k) => ({
        group: "",
        title: PLATFORMS[k].name,
        href: `/admin/propojeni?otevrit=${k}#${k}`,
      })),
    );
  add(
    "Inzeráty",
    7,
    allListings(owner ? undefined : me.id)
      .filter((l) => has(l.number, l.title, l.city, l.district, l.street, l.broker_name))
      .map((l) => ({ group: "", title: `${l.number} ${l.title}`, note: `${STATUSES[l.status]} · ${l.city}`, href: `/admin/inzeraty/${l.id}` })),
  );
  add(
    "Poptávky",
    5,
    allLeads(owner ? undefined : me.id)
      .filter((l) => has(l.name, l.email, l.message, l.note, l.listing_title) || phone(l.phone))
      .map((l) => ({
        group: "",
        title: l.name,
        note: [l.handled ? "Vyřízená" : "Nevyřízená", l.phone ?? l.email].filter(Boolean).join(" · "),
        href: `/admin/poptavky?stav=vse&id=${l.id}#p-${l.id}`,
      })),
  );
  if (owner) {
    add(
      "Lidé",
      5,
      allUsers()
        .filter((u) => has(u.name, u.email, u.title) || phone(u.phone))
        .map((u) => ({ group: "", title: u.name, note: `${ROLES[u.role]} · ${u.email}`, href: `/admin/makleri/${u.id}` })),
    );
    const own = overrides();
    add(
      "Texty na webu",
      6,
      TEXT_PAGES.flatMap((p) =>
        p.fields
          .filter((f) => has(p.name, f.label, f.kind === "photo" ? "" : plainText(own[f.key] ?? f.text)))
          .map((f) => ({ group: "", title: `${p.name}: ${f.label.toLowerCase()}`, note: f.kind === "photo" ? "Fotka" : plainText(own[f.key] ?? f.text).slice(0, 80), href: `/admin/web/texty?stranka=${p.key}#${CSS_ID(f.key)}` })),
      ),
    );
  }
  return Response.json(hits, { headers: { "cache-control": "no-store" } });
}

const CSS_ID = (key: string) => `t-${key.replace(/[^\w]/g, "-")}`;
