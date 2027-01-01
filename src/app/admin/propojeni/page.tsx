import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getContent } from "@/lib/content";
import { db } from "@/lib/db";
import { pragueTime } from "@/lib/format";
import { FEED_FORMATS, feedCount, partnerFeeds } from "@/lib/partner-feeds";
import { PLATFORMS, PLATFORM_KEYS, type PlatformKey } from "@/lib/platforms";
import { confSource, lastTest, platformState, rawConf, type PlatformState } from "@/lib/settings";
import { siteUrl } from "@/lib/seo";
import { measures } from "@/lib/tracking";
import { AdminNav } from "../AdminNav";
import { ConfirmButton, CopyLine } from "../ui";
import { syncAllAction } from "../actions";
import { deletePartnerFeedAction, forgetPlatformAction, pausePlatformAction, togglePartnerFeedAction } from "../platform-actions";
import { PartnerFeedForm, PlatformForm, TestForm } from "./PlatformForms";
import { IconArrow, IconDown, IconSync } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Propojení · Administrace", robots: { index: false } };

const STATE: Record<PlatformState, string> = { on: "Zapnuto", paused: "Pozastaveno", missing: "Čeká na přístup" };
const DOT: Record<PlatformState, string> = { on: "live", paused: "removed", missing: "dry_run" };
const GROUPS = [
  { key: "portal", id: "portaly", title: "Realitní portály" },
  { key: "mail", id: "emaily", title: "E-maily" },
  { key: "ads", id: "reklama", title: "Měření a reklama" },
] as const;

type Sums = Record<string, { live: number; error: number; last: string | null }>;
function exportSums(): Sums {
  const rows = db()
    .prepare("SELECT portal, SUM(state = 'live') AS live, SUM(state = 'error') AS error, MAX(CASE WHEN state IN ('live', 'removed') THEN synced_at END) AS last FROM portal_exports GROUP BY portal")
    .all() as { portal: string; live: number; error: number; last: string | null }[];
  return Object.fromEntries(rows.map((r) => [r.portal, r]));
}

function Row({ id, dot, name, state, note, children, open }: { id: string; dot: string; name: string; state: string; note?: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="adm-plat" id={id} open={open}>
      <summary>
        <span className="adm-dot" data-state={dot} />
        <strong>{name}</strong>
        <span className="adm-plat-note">{note}</span>
        <span className="adm-plat-state">{state}</span>
        <IconDown />
      </summary>
      <div className="adm-plat-body">{children}</div>
    </details>
  );
}

export default async function Propojeni({ searchParams }: { searchParams: Promise<{ otevrit?: string }> }) {
  const me = await requireOwner();
  const { otevrit } = await searchParams;
  const sums = exportSums();
  const site = siteUrl();
  const feeds = partnerFeeds();
  const tracking = getContent("tracking");
  const row = (k: PlatformKey) => {
    const p = PLATFORMS[k];
    const state = platformState(k);
    const s = sums[k];
    const test = lastTest(k);
    const saved = p.fields.some((f) => confSource(f.name) === "saved" || confSource(f.name) === "broken");
    const fields = Object.fromEntries(p.fields.map((f) => [f.name, { value: f.secret ? "" : (rawConf(f.name) ?? ""), source: confSource(f.name) }]));
    const note = s?.error ? `Chyba u ${s.error} inz.` : s?.live ? `${s.live} inz. na portálu` : test && !test.ok ? "Poslední zkouška se nepovedla" : "";
    return (
      <Row key={k} id={k} dot={s?.error && state === "on" ? "error" : DOT[state]} name={p.name} state={STATE[state]} note={note} open={otevrit === k}>
        <p>{p.about}</p>
        {state === "missing" ? <p className="adm-hint">{p.how}</p> : null}
        {s?.last || test ? (
          <dl className="adm-facts tnum">
            {s?.last ? (
              <div>
                <dt>Naposledy odesláno</dt>
                <dd>{pragueTime(s.last)}</dd>
              </div>
            ) : null}
            {test ? (
              <div data-bad={test.ok ? undefined : "true"}>
                <dt>Poslední zkouška {pragueTime(test.at)}</dt>
                <dd>{test.message}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {s?.error ? (
          <Link className="link-arrow" href={`/admin/inzeraty?portal=${k}`}>
            Inzeráty s chybou <IconArrow />
          </Link>
        ) : null}
        <PlatformForm p={p} fields={fields} />
        <div className="adm-plat-foot">
          {p.test ? <TestForm platform={k} off={state !== "on"} /> : null}
          {k === "poski" ? (
            <Link className="btn btn-line adm-sm" href="/admin/poski">
              Načítání a historie
            </Link>
          ) : null}
          {state !== "missing" ? (
            <form action={pausePlatformAction}>
              <input type="hidden" name="platform" value={k} />
              <input type="hidden" name="off" value={state === "paused" ? "0" : "1"} />
              <button className="btn btn-line adm-sm" type="submit" title={state === "on" ? p.pause : undefined}>
                {state === "paused" ? "Zapnout" : "Pozastavit"}
              </button>
            </form>
          ) : null}
          {saved ? (
            <form action={forgetPlatformAction}>
              <input type="hidden" name="platform" value={k} />
              <ConfirmButton className="btn btn-line adm-sm adm-danger" ask={`Smazat uložený přístup k: ${p.name}? Budete ho muset zadat znovu.`}>
                Smazat přístup
              </ConfirmButton>
            </form>
          ) : null}
        </div>
        {state !== "missing" ? <p className="adm-hint">{state === "paused" ? p.pause : `Po pozastavení: ${p.pause}`}</p> : null}
      </Row>
    );
  };
  const formats = { ...FEED_FORMATS };
  const count = (f: Parameters<typeof feedCount>[0]) => `${feedCount(f)} nabídek`;
  return (
    <>
      <AdminNav active="propojeni" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Propojení</h1>
          <form action={syncAllAction}>
            <button className="btn btn-line" type="submit">
              <IconSync /> Odeslat všechny inzeráty
            </button>
          </form>
        </div>
        <p className="adm-lead">Hesla a klíče se ukládají zašifrované a zpátky se nikdy neukážou, ani vám. Vidí a mění je jen majitel a admin.</p>
        {GROUPS.map((g) => (
          <section key={g.key} className="adm-sec" id={g.id} aria-labelledby={`${g.id}-h`}>
            <h2 id={`${g.id}-h`}>{g.title}</h2>
            <div className="adm-plats">
              {PLATFORM_KEYS.filter((k) => PLATFORMS[k].group === g.key).map(row)}
              {g.key === "portal" ? (
                <>
                  <Row id="feed" dot="live" name="Obecný XML feed" state="Zapnuto" note={count({ format: "lumax", country: "" })}>
                    <p>Pro portály, které si nabídky stahují samy. Obsahuje inzeráty, které mají feed zaškrtnutý.</p>
                    <CopyLine value={`${site}/feeds/lumax.xml`} label="Adresa obecného feedu" />
                  </Row>
                  <Row id="propertyfinder" dot="live" name="Property Finder (Egypt)" state="Zapnuto" note={count({ format: "propertyfinder", country: "EG" })}>
                    <p>Anglický feed egyptských nabídek. Adresu vložte v účtu Property Finder do nastavení XML importu.</p>
                    <CopyLine value={`${site}/feeds/propertyfinder.xml`} label="Adresa feedu pro Property Finder" />
                  </Row>
                </>
              ) : null}
              {g.key === "ads" ? (
                <>
                  <Row id="mereni" dot={measures(tracking) ? "live" : "dry_run"} name="Google Analytics, Google Ads, Meta Pixel, TikTok, Sklik" state={measures(tracking) ? "Zapnuto" : "Čeká na ID"}>
                    <p>Stačí vložit ID služby. Měří se jen návštěvníci, kteří dají souhlas v cookie liště.</p>
                    <Link className="btn btn-line adm-sm adm-self-start" href="/admin/web#mereni">
                      Vyplnit ID
                    </Link>
                  </Row>
                  <Row id="katalogy" dot="live" name="Katalog nabídek pro reklamu" state="Zapnuto">
                    <p>Pro retargeting: návštěvník uvidí v reklamě nemovitost, kterou si prohlížel.</p>
                    <CopyLine value={`${site}/feeds/meta-nemovitosti.xml`} label="Katalog pro Meta" />
                    <CopyLine value={`${site}/feeds/google-remarketing.csv`} label="Katalog pro Google Ads" />
                  </Row>
                </>
              ) : null}
            </div>
          </section>
        ))}
        <section className="adm-sec" id="dalsi" aria-labelledby="dalsi-h">
          <h2 id="dalsi-h">Další portály</h2>
          <p className="adm-hint">
            Každý portál dostane vlastní adresu. Vidíte, kdy si nabídky naposledy stáhl, a můžete ho kdykoli vypnout. Do feedu jdou inzeráty, které mají u portálů zaškrtnutý stejný
            formát.
          </p>
          <div className="adm-plats">
            {feeds.map((f) => (
              <Row
                key={f.id}
                id={`feed-${f.id}`}
                dot={f.active ? "live" : "removed"}
                name={f.name}
                state={f.active ? "Zapnuto" : "Vypnuto"}
                note={f.last_at ? `Staženo ${pragueTime(f.last_at)}` : "Zatím nestaženo"}
              >
                <CopyLine value={`${site}/feeds/partner/${f.token}.xml`} label={`Adresa feedu pro ${f.name}`} />
                <p className="adm-hint tnum">
                  Teď obsahuje {count(f)}. Stažení celkem: {f.hits}.
                </p>
                <PartnerFeedForm f={{ id: f.id, name: f.name, format: f.format, country: f.country }} formats={formats} />
                <div className="adm-plat-foot">
                  <form action={togglePartnerFeedAction}>
                    <input type="hidden" name="id" value={f.id} />
                    <button className="btn btn-line adm-sm" type="submit">
                      {f.active ? "Vypnout" : "Zapnout"}
                    </button>
                  </form>
                  <form action={deletePartnerFeedAction}>
                    <input type="hidden" name="id" value={f.id} />
                    <ConfirmButton className="btn btn-line adm-sm adm-danger" ask={`Smazat feed ${f.name}? Jeho adresa přestane fungovat.`}>
                      Smazat
                    </ConfirmButton>
                  </form>
                </div>
              </Row>
            ))}
          </div>
          <div className="adm-card">
            <h3>Přidat portál</h3>
            <PartnerFeedForm formats={formats} />
          </div>
        </section>
      </main>
    </>
  );
}
