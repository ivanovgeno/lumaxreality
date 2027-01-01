import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { overrides, TEXT_PAGES, textPage } from "@/lib/texts";
import { AdminNav } from "../../AdminNav";
import { WebTabs } from "../WebTabs";
import { TextsForm } from "./TextsForm";
import { IconExternal } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Texty a fotky · Administrace", robots: { index: false } };

export default async function Texty({ searchParams }: { searchParams: Promise<{ stranka?: string }> }) {
  const me = await requireOwner();
  const page = textPage((await searchParams).stranka ?? "") ?? TEXT_PAGES[0];
  const own = overrides();
  return (
    <>
      <AdminNav active="web" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Obsah webu</h1>
          <Link className="btn btn-line adm-sm" href={page.path} target="_blank">
            Zobrazit stránku <IconExternal />
          </Link>
        </div>
        <WebTabs active="texty" />
        <div className="adm-twocol">
          <nav className="adm-pages" aria-label="Stránky webu">
            {TEXT_PAGES.map((p) => {
              const n = p.fields.filter((f) => own[f.key]).length;
              return (
                <Link key={p.key} href={`/admin/web/texty?stranka=${p.key}`} aria-current={p.key === page.key ? "page" : undefined}>
                  {p.name}
                  {n ? <small className="tnum">{n} upraveno</small> : null}
                </Link>
              );
            })}
          </nav>
          <div>
            <h2 className="adm-h2">{page.name}</h2>
            <p className="adm-hint">
              Zlatě zvýrazníte slova takto: *zlatě*. Tučně: **tučně**. Odkaz: [text odkazu](https://…). Vyprázdněné pole vrátí původní text. Právní texty se tu nemění, jejich znění má
              schválit advokát.
            </p>
            <TextsForm
              key={page.key}
              page={page.key}
              rows={page.fields.map((f) => ({ key: f.key, id: `t-${f.key.replace(/[^\w]/g, "-")}`, label: f.label, kind: f.kind, original: f.text, value: own[f.key] ?? f.text, max: f.max }))}
            />
          </div>
        </div>
      </main>
    </>
  );
}
