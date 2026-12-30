/** The office claim: hero, footer and the page title. */
export const CLAIM = "Maximum pro váš domov";

/** Starting values. Phone, e-mail, address and social links are then edited in Administrace → Web; pages read them through src/lib/office.ts. */
export const CONTACT = {
  company: "LUMAX REALITY s.r.o.",
  person: "Maxmilian Dlabola",
  role: "jednatel a realitní makléř",
  phone: "+420 733 509 348",
  phoneHref: "tel:+420733509348",
  email: "dlabola@lumaxreality.cz",
  street: "Na Zavadilce 795",
  city: "551 01 Jaroměř",
  spot: { lat: 50.3455485, lng: 15.910449, exact: true }, // the office on Google Maps
  ico: "24983748",
  instagram: "https://www.instagram.com/lumaxreality.cz/",
  // empty = the icon is not shown; fill in the profile links when they are known
  facebook: "https://www.facebook.com/lumaxreality",
  tiktok: "https://www.tiktok.com/@lumaxreality.cz",
  blog: "https://www.black-reality.cz/",
};

/** The starting team, until it is saved in Administrace → Web → Náš tým: people who have no account in the administration. Once an account with the same name exists, it takes over. */
export const PEOPLE: { key: string; name: string; title: string; phone?: string; email?: string; photo_url?: string }[] = [
  { key: "daniel-krc", name: "Daniel Krč", title: "jednatel a specialista na Egypt", phone: "+420 773 474 421", email: "krc@lumaxreality.cz", photo_url: "/photos/tym/daniel-krc.webp" },
  { key: "lucie-fapso", name: "Lucie Fapšo", title: "realitní makléřka", phone: "+420 601 010 603", email: "fapso@lumaxreality.cz", photo_url: "/photos/tym/lucie-fapso.webp" },
  { key: "vojtech-kratky", name: "Ing. Vojtěch Krátký", title: "realitní makléř", phone: "+420 777 789 449", email: "kratky@lumaxreality.cz", photo_url: "/photos/tym/vojtech-kratky.webp" },
  { key: "kristyna-skodova", name: "Kristýna Škodová", title: "realitní makléřka", phone: "+420 775 384 808", email: "skodova@lumaxreality.cz", photo_url: "/photos/tym/kristyna-skodova.webp" },
  { key: "frantisek-divisek", name: "JUDr. František Divíšek", title: "advokát", phone: "+420 775 990 127", email: "divisek@ppsadvokati.cz", photo_url: "/photos/tym/frantisek-divisek.webp" },
  { key: "geno-ivanov", name: "Geno Ivanov", title: "foto a video expert", phone: "+420 773 210 194", email: "video@ivproduction.cz", photo_url: "/photos/tym/geno-ivanov.webp" },
  { key: "voge-media", name: "VOGE Media", title: "marketingová agentura", phone: "+420 737 188 557", email: "info@vogemedia.cz", photo_url: "/photos/tym/voge-media.webp" },
  { key: "ludmila-krcova", name: "Ludmila Krčová", title: "tvář Egypta", photo_url: "/photos/tym/ludmila-krcova.webp" },
];

export const NAV = [
  { href: "/nabidka", label: "Nabídka" },
  { href: "/chci-prodat", label: "Chci prodat" },
  { href: "/sluzby", label: "Služby" },
  { href: "/realizovano", label: "Realizováno" },
  { href: "/o-nas", label: "O nás" },
];
