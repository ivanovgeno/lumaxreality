import Link from "next/link";

export const WebTabs = ({ active }: { active: "obsah" | "texty" }) => (
  <nav className="adm-tabs adm-tabs-page" aria-label="Části obsahu webu">
    <Link href="/admin/web" aria-current={active === "obsah" ? "page" : undefined}>
      Kontakty, tým, recenze a měření
    </Link>
    <Link href="/admin/web/texty" aria-current={active === "texty" ? "page" : undefined}>
      Texty a fotky stránek
    </Link>
  </nav>
);
