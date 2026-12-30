import type { Metadata } from "next";
import Link from "next/link";
import { allListings } from "@/lib/listings";
import { allExports, portalStatus } from "@/lib/portals";
import { formatPrice } from "@/lib/format";
import { COUNTRIES, EXPORT_STATES, PORTALS, STATUSES, type PortalKey } from "@/lib/codebook";
import { AdminNav } from "./AdminNav";
import { poskiImportAction, syncAllAction } from "./actions";
import { lastPoskiRuns, poskiFeedConfigured } from "@/lib/poski/import";
import { isOwner, requireUser } from "@/lib/auth";
import { allUsers } from "@/lib/users";
import { IconPlus, IconSync } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inzeráty · Administrace", robots: { index: false } };

type Sp = Promise<{ stav?: string; zeme?: string; q?: string; makler?: string; odepreno?: string; poski?: string }>;

export default async function Admin({ searchParams }: { searchParams: Sp }) {
  const me = await requireUser();
  const owner = isOwner(me);
  const sp = await searchParams;
  const brokers = owner ? allUsers() : [];
  const exports = allExports();
  const byListing = new Map<number, Map<PortalKey, (typeof exports)[number]>>();
  for (const e of exports) {
    if (!byListing.has(e.listing_id)) byListing.set(e.listing_id, new Map());
    byListing.get(e.listing_id)!.set(e.portal, e);
  }
  const all = allListings(owner ? undefined : me.id);
  const q = sp.q?.toLowerCase().trim();
  const rows = all.filter(
    (l) =>
      (!sp.stav || l.status === sp.stav) &&
      (!sp.zeme || l.country === sp.zeme) &&
      (!owner || !sp.makler || String(l.broker_id) === sp.makler) &&
      (!q || `${l.number} ${l.title} ${l.city} ${l.district ?? ""}`.toLowerCase().includes(q)),
  );
  const portals = portalStatus();
  const poskiRun = owner ? lastPoskiRuns(1)[0] : undefined;
  const poskiCount = all.filter((l) => l.source === "poski").length;
  const counts = Object.fromEntries(Object.keys(STATUSES).map((s) => [s, all.filter((l) => l.status === s).length]));

  return (
    <>
      <AdminNav active="inzeraty" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>{owner ? "Inzeráty" : "Moje inzeráty"}</h1>
          <div className="adm-actions">
            {owner ? (
              <form action={syncAllAction}>
                <button className="btn btn-line" type="submit">
                  <IconSync /> Synchronizovat vše
                </button>
              </form>
            ) : null}
            <Link className="btn btn-gold" href="/admin/inzeraty/novy">
              <IconPlus /> Nový inzerát
            </Link>
          </div>
        </div>

        {sp.odepreno ? (
          <p className="form-msg" data-kind="error" role="alert" style={{ marginBottom: 16 }}>
            Tahle část administrace je jen pro majitele kanceláře.
          </p>
        ) : null}
        <section className="adm-portals" aria-label="Stav napojení portálů">
          {portals.map((p) => (
            <div key={p.key} className="adm-portal">
              <span className="adm-dot" data-state={p.configured ? (p.kind === "feed" ? "in_feed" : "live") : "dry_run"} />
              <div>
                <strong>{p.label}</strong>
                <span>
                  {p.kind === "feed"
                    ? `Feed ${p.key === "propertyfinder" ? "/feeds/propertyfinder.xml" : "/feeds/lumax.xml"}`
                    : p.configured
                      ? "Napojeno, odesílá se automaticky"
                      : "Zkušební režim: chybí přístupové údaje"}
                </span>
              </div>
            </div>
          ))}
        </section>

        {owner ? (
          <section className="adm-poski" aria-label="Poski REAL">
            <div>
              <strong>Poski REAL</strong>
              <span>
                {poskiFeedConfigured()
                  ? `Z Poski na web: ${poskiCount} ${poskiCount === 1 ? "nabídka" : poskiCount >= 2 && poskiCount <= 4 ? "nabídky" : "nabídek"} se spravuje v Poski.`
                  : "Z Poski na web: čeká na odkaz na export (POSKI_FEED_URL)."}
                {poskiRun
                  ? ` Poslední načtení ${poskiRun.at.slice(0, 16)}: nové ${poskiRun.created}, změněné ${poskiRun.updated}, stažené ${poskiRun.archived}.`
                  : ""}
              </span>
              {poskiRun?.message ? <small>{poskiRun.message}</small> : null}
              {sp.poski === "chyba" ? (
                <small role="alert" data-kind="error">
                  Načtení se nepovedlo. Důvod je výše.
                </small>
              ) : null}
            </div>
            <form action={poskiImportAction}>
              <button className="btn btn-line" type="submit" disabled={!poskiFeedConfigured()}>
                <IconSync /> Načíst z Poski REAL
              </button>
            </form>
          </section>
        ) : null}

        <form className="adm-filter" method="get">
          <input className="input" name="q" placeholder="Hledat číslo, název, obec…" defaultValue={sp.q} aria-label="Hledat" />
          <select className="input" name="stav" defaultValue={sp.stav ?? ""} aria-label="Stav">
            <option value="">Všechny stavy ({all.length})</option>
            {Object.entries(STATUSES).map(([k, v]) => (
              <option key={k} value={k}>
                {v} ({counts[k]})
              </option>
            ))}
          </select>
          <select className="input" name="zeme" defaultValue={sp.zeme ?? ""} aria-label="Země">
            <option value="">Všechny země</option>
            <option value="CZ">Česká republika</option>
            <option value="EG">Egypt</option>
          </select>
          {owner ? (
            <select className="input" name="makler" defaultValue={sp.makler ?? ""} aria-label="Makléř">
              <option value="">Všichni makléři</option>
              {brokers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.active ? "" : " (vypnutý)"}
                </option>
              ))}
            </select>
          ) : null}
          <button className="btn btn-line" type="submit">
            Filtrovat
          </button>
        </form>

        <div className="adm-table-wrap">
          <table className="adm-table tnum">
            <thead>
              <tr>
                <th scope="col">Č.</th>
                <th scope="col">Inzerát</th>
                {owner ? <th scope="col">Makléř</th> : null}
                <th scope="col">Země</th>
                <th scope="col">Cena</th>
                <th scope="col">Stav</th>
                {(Object.keys(PORTALS) as PortalKey[]).map((k) => (
                  <th key={k} scope="col" className="c" title={PORTALS[k].label}>
                    {k === "sreality" ? "Sreality" : k === "idnes" ? "iDNES" : k === "feed" ? "Feed" : k === "poski" ? "Poski" : "PF"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const ex = byListing.get(l.id);
                return (
                  <tr key={l.id}>
                    <td>{l.number}</td>
                    <td>
                      <Link href={`/admin/inzeraty/${l.id}`} className="adm-title">
                        {l.images[0] ? <img src={l.images[0].url} alt="" loading="lazy" /> : <span className="adm-noimg" />}
                        <span>
                          {l.title}
                          <small>
                            {l.district ? `${l.city} – ${l.district}` : l.city}
                            {l.source === "poski" ? " · spravuje se v Poski REAL" : ""}
                          </small>
                        </span>
                      </Link>
                    </td>
                    {owner ? <td>{l.broker_name}</td> : null}
                    <td>{COUNTRIES[l.country]}</td>
                    <td>{formatPrice(l)}</td>
                    <td>
                      <span className="adm-status" data-status={l.status}>
                        {STATUSES[l.status]}
                      </span>
                    </td>
                    {(Object.keys(PORTALS) as PortalKey[]).map((k) => {
                      const e = ex?.get(k);
                      return (
                        <td key={k} className="c">
                          <span
                            className="adm-dot"
                            data-state={e?.state ?? "none"}
                            title={e ? `${EXPORT_STATES[e.state]}${e.message ? `: ${e.message}` : ""}` : "Zatím nesynchronizováno"}
                          />
                          <span className="sr-only">{e ? EXPORT_STATES[e.state] : "Nesynchronizováno"}</span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length ? (
            <p className="adm-empty">
              {all.length ? "Žádný inzerát neodpovídá filtru." : "Zatím tu nemáte žádný inzerát. Začněte tlačítkem Nový inzerát."}
            </p>
          ) : null}
        </div>
      </main>
    </>
  );
}
