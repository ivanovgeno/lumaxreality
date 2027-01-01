import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { poskiImportConfigured } from "@/lib/poski/client";
import { lastPoskiRuns, poskiFeedConfigured } from "@/lib/poski/import";
import { poskiEvery, runningJob } from "@/lib/poski/jobs";
import { IconSync } from "@/components/icons";
import { paused } from "@/lib/settings";
import { AdminNav } from "../AdminNav";
import { poskiJobAction } from "../actions";
import { Refresh } from "./Refresh";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poski REAL · Administrace", robots: { index: false } };

const KIND = { import: "Nabídky z Poski", leads: "Poptávky z portálů", send: "Odeslání do Poski", check: "Kontrola spojení" } as const;

function Job({ job, label, off, gold }: { job: string; label: string; off: boolean; gold?: boolean }) {
  return (
    <form action={poskiJobAction}>
      <input type="hidden" name="job" value={job} />
      <button className={`btn ${gold ? "btn-gold" : "btn-line"} adm-sm`} type="submit" disabled={off}>
        <IconSync /> {label}
      </button>
    </form>
  );
}

const when = (at: string) => new Date(`${at.replace(" ", "T")}Z`).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function Poski() {
  const me = await requireOwner();
  const feed = poskiFeedConfigured();
  const push = poskiImportConfigured();
  const running = runningJob();
  const runs = lastPoskiRuns(20);
  const count = (sql: string) => (db().prepare(sql).get() as { n: number }).n;
  const inPoski = count("SELECT COUNT(*) AS n FROM listings WHERE source = 'poski' AND status IN ('active', 'reserved')");
  const sent = count("SELECT COUNT(*) AS n FROM portal_exports WHERE portal = 'poski' AND state = 'live'");
  const failed = db()
    .prepare("SELECT l.id, l.number, l.title, e.message FROM portal_exports e JOIN listings l ON l.id = e.listing_id WHERE e.portal = 'poski' AND e.state = 'error' ORDER BY e.synced_at DESC LIMIT 20")
    .all() as { id: number; number: string; title: string; message: string | null }[];
  const every = poskiEvery();
  const off = paused("poski");
  return (
    <>
      <AdminNav active="propojeni" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/propojeni">← Propojení</Link>
        </p>
        <div className="adm-head">
          <h1>Poski REAL</h1>
          <div className="adm-actions">
            <Link className="btn btn-line adm-sm" href="/admin/propojeni?otevrit=poski#poski">
              Přístup k Poski
            </Link>
            <Job job="check" label="Vyzkoušet spojení" off={!!running || !(feed || push)} />
          </div>
        </div>
        {running ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            Právě to běží. Výsledek se objeví v historii, první načtení se všemi fotkami trvá i několik minut.
            <Refresh />
          </p>
        ) : null}
        <div className="adm-editor">
          <section className="adm-card" aria-labelledby="z-poski">
            <h2 id="z-poski">Z Poski na web</h2>
            <p className="adm-hint">
              Makléř pracuje v Poski a web si nabídky stahuje: texty, cenu, fotky, stav i makléře. Obchody, provize, náklady a doklady zůstávají jen tady.
            </p>
            <p className="adm-poski-state">
              <span className="adm-dot" data-state={feed ? "live" : "dry_run"} />
              {feed ? `Připojeno. V nabídce je ${inPoski} nemovitostí vedených v Poski.` : off ? "Propojení je pozastavené." : "Čeká na odkaz na XML export od podpory Poski. Vložte ho v části Propojení."}
            </p>
            <div className="adm-actions">
              <Job job="import" label="Načíst nabídky" off={!!running || !feed} gold />
            </div>
          </section>
          <section className="adm-card" aria-labelledby="do-poski">
            <h2 id="do-poski">Z webu do Poski</h2>
            <p className="adm-hint">
              Makléř pracuje tady a u inzerátu zaškrtne portál Poski REAL. Při uložení se nabídka v Poski založí nebo upraví i s fotkami. Po stažení z webu se tam jen vypne, nic se nemaže. Stejným přístupem se stahují
              poptávky z portálů a počty zobrazení.
            </p>
            <p className="adm-poski-state">
              <span className="adm-dot" data-state={push ? "live" : "dry_run"} />
              {push ? `Připojeno. Web má v Poski ${sent} nabídek.` : off ? "Propojení je pozastavené." : "Čeká na přístup k importu od podpory Poski. Vložte ho v části Propojení."}
            </p>
            <div className="adm-actions">
              <Job job="send" label="Odeslat čekající" off={!!running || !push} gold />
              <Job job="leads" label="Načíst poptávky" off={!!running || !push} />
              <Link className="btn btn-line adm-sm" href="/admin/poptavky">
                Poptávky
              </Link>
            </div>
            {failed.length ? (
              <ul className="adm-poski-failed">
                {failed.map((f) => (
                  <li key={f.id}>
                    <Link href={`/admin/inzeraty/${f.id}`}>
                      {f.number} · {f.title}
                    </Link>
                    <span>{f.message}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          <section className="adm-card" aria-labelledby="historie">
            <h2 id="historie">Historie</h2>
            <p className="adm-hint">
              {!feed && !push
                ? "Jakmile vložíte přístup v části Propojení, poběží výměna sama."
                : !every
                  ? "Automatický běh je vypnutý."
                  : feed && !lastPoskiRuns(1, "import").length
                    ? "Automatický běh se zapne po prvním ručním načtení nabídek."
                    : `Běží samo každých ${every} minut, dokud je server zapnutý.`}
            </p>
            {runs.length ? (
              <ol className="adm-poski-runs">
                {runs.map((r) => (
                  <li key={r.id}>
                    <span className="adm-dot" data-state={r.ok ? "live" : "error"} />
                    <time className="tnum">{when(r.at)}</time>
                    <strong>{KIND[r.kind]}</strong>
                    <span>
                      {r.ok ? "" : "Nepovedlo se. "}
                      {r.kind === "import" ? `Nové ${r.created}, změněné ${r.updated}, stažené z webu ${r.archived}. ` : ""}
                      {r.message}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="adm-empty">Zatím nic neproběhlo.</p>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
