import type { Metadata } from "next";
import Link from "next/link";
import { allListings, type Listing } from "@/lib/listings";
import { allExports, type ExportRow } from "@/lib/portals";
import { formatPrice } from "@/lib/format";
import { PORTALS, STATUSES, type PortalKey } from "@/lib/codebook";
import { AdminNav } from "../AdminNav";
import { AutoSelect } from "../ui";
import { isOwner, requireUser } from "@/lib/auth";
import { allUsers } from "@/lib/users";
import { IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inzeráty · Administrace", robots: { index: false } };

type Sp = Promise<{ stav?: string; zeme?: string; q?: string; makler?: string; portal?: string; razeni?: string }>;

const flat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Short enough for a table cell. */
const portalName = (k: PortalKey) => PORTALS[k].label.replace(/ \(.*/, "");
const SORT = { stav: "Podle stavu", upravene: "Naposledy upravené", levne: "Od nejlevnějších", drahe: "Od nejdražších" } as const;

/** What the office needs to know about the portals at a glance: is something wrong, is it out. */
function portalNote(l: Listing, ex: Map<PortalKey, ExportRow> | undefined): { text: string; state: string; title?: string } {
  if (l.status !== "active" && l.status !== "reserved") return { text: "Není v nabídce", state: "none" };
  const rows = l.portals.flatMap((k) => (ex?.get(k) ? [ex.get(k)!] : []));
  const bad = rows.filter((e) => e.state === "error");
  if (bad.length) return { text: `Chyba: ${bad.map((e) => portalName(e.portal)).join(", ")}`, state: "error", title: bad.map((e) => e.message).join(" ") };
  const out = rows.filter((e) => e.state === "live" || e.state === "in_feed");
  const wait = rows.filter((e) => e.state === "dry_run" || e.state === "queued");
  const names = (x: ExportRow[]) => x.map((e) => portalName(e.portal)).join(", ");
  if (out.length) return { text: names(out), state: "live", title: wait.length ? `Čeká na přístup: ${names(wait)}` : undefined };
  if (wait.length) return { text: "Čeká na přístup", state: "dry_run", title: names(wait) };
  return { text: "Nikam se neposílá", state: "none" };
}

export default async function Inzeraty({ searchParams }: { searchParams: Sp }) {
  const me = await requireUser();
  const owner = isOwner(me);
  const sp = await searchParams;
  const brokers = owner ? allUsers() : [];
  const byListing = new Map<number, Map<PortalKey, ExportRow>>();
  for (const e of allExports()) {
    if (!byListing.has(e.listing_id)) byListing.set(e.listing_id, new Map());
    byListing.get(e.listing_id)!.set(e.portal, e);
  }
  const all = allListings(owner ? undefined : me.id);
  const words = flat(sp.q ?? "").split(/\s+/).filter(Boolean);
  const portal = sp.portal && Object.hasOwn(PORTALS, sp.portal) ? (sp.portal as PortalKey) : null;
  // everything but the state, so the counts on the tabs match what a click shows
  const found = all.filter((l) => {
    const hay = flat(`${l.number} ${l.title} ${l.city} ${l.district ?? ""} ${l.street ?? ""}`);
    return (
      (!sp.zeme || l.country === sp.zeme) &&
      (!owner || !sp.makler || String(l.broker_id) === sp.makler) &&
      (!portal || byListing.get(l.id)?.get(portal)?.state === "error") &&
      words.every((w) => hay.includes(w))
    );
  });
  const rows = found.filter((l) => !sp.stav || l.status === sp.stav);
  if (sp.razeni === "upravene") rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  // prices in euros and crowns do not compare, so the crowns go first
  if (sp.razeni === "levne" || sp.razeni === "drahe")
    rows.sort((a, b) => a.currency.localeCompare(b.currency) || (sp.razeni === "levne" ? 1 : -1) * ((a.price ?? 0) - (b.price ?? 0)));
  const to = (change: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...change }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/inzeraty${p.size ? `?${p}` : ""}`;
  };
  const filtered = !!(words.length || sp.zeme || (owner && sp.makler) || portal);
  const states = (Object.keys(STATUSES) as (keyof typeof STATUSES)[]).map((k) => [k, found.filter((l) => l.status === k).length] as const).filter(([k, n]) => n || k === sp.stav);

  return (
    <>
      <AdminNav active="inzeraty" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>{owner ? "Inzeráty" : "Moje inzeráty"}</h1>
          <Link className="btn btn-gold" href="/admin/inzeraty/novy">
            <IconPlus /> Nový inzerát
          </Link>
        </div>

        <nav className="adm-tabs adm-tabs-page" aria-label="Stav inzerátu">
          <Link href={to({ stav: undefined })} aria-current={!sp.stav ? "page" : undefined}>
            Všechny <span className="tnum">{found.length}</span>
          </Link>
          {states.map(([k, n]) => (
            <Link key={k} href={to({ stav: k })} aria-current={sp.stav === k ? "page" : undefined}>
              {STATUSES[k]} <span className="tnum">{n}</span>
            </Link>
          ))}
        </nav>

        <form className="adm-filter" method="get" action="/admin/inzeraty">
          {sp.stav ? <input type="hidden" name="stav" value={sp.stav} /> : null}
          {portal ? <input type="hidden" name="portal" value={portal} /> : null}
          <input className="input" type="search" name="q" placeholder="Číslo, název, obec nebo ulice" defaultValue={sp.q} aria-label="Hledat inzerát" />
          <AutoSelect name="zeme" value={sp.zeme} label="Země">
            <option value="">Česko i Egypt</option>
            <option value="CZ">Česká republika</option>
            <option value="EG">Egypt</option>
          </AutoSelect>
          {owner ? (
            <AutoSelect name="makler" value={sp.makler} label="Makléř">
              <option value="">Všichni makléři</option>
              {brokers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.active ? "" : " (vypnutý)"}
                </option>
              ))}
            </AutoSelect>
          ) : null}
          <AutoSelect name="razeni" value={sp.razeni} label="Řazení">
            {Object.entries(SORT).map(([k, v]) => (
              <option key={k} value={k === "stav" ? "" : k}>
                {v}
              </option>
            ))}
          </AutoSelect>
          <button className="btn btn-line" type="submit">
            Hledat
          </button>
        </form>
        {filtered ? (
          <p className="adm-found">
            <span className="tnum">Nalezeno {rows.length}</span>
            {portal ? <span>jen s chybou na {PORTALS[portal].label}</span> : null}
            <Link href={sp.stav ? `/admin/inzeraty?stav=${sp.stav}` : "/admin/inzeraty"}>Zrušit filtry</Link>
          </p>
        ) : null}

        <div className="adm-table-wrap">
          <table className="adm-table adm-cards tnum">
            <thead>
              <tr>
                <th scope="col">Inzerát</th>
                <th scope="col">Stav</th>
                <th scope="col" className="r">
                  Cena
                </th>
                {owner ? <th scope="col">Makléř</th> : null}
                <th scope="col">Portály</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const p = portalNote(l, byListing.get(l.id));
                return (
                  <tr key={l.id}>
                    <td data-l="">
                      <Link href={`/admin/inzeraty/${l.id}`} className="adm-title">
                        {l.images[0] ? <img src={l.images[0].url} alt="" loading="lazy" /> : <span className="adm-noimg" />}
                        <span>
                          {l.title}
                          <small>
                            {l.number} · {l.district ? `${l.city} – ${l.district}` : l.city}
                            {l.source === "poski" ? " · z Poski REAL" : ""}
                          </small>
                        </span>
                      </Link>
                    </td>
                    <td data-l="Stav">
                      <span className="adm-status" data-status={l.status}>
                        {STATUSES[l.status]}
                      </span>
                    </td>
                    <td data-l="Cena" className="r">
                      {formatPrice(l)}
                    </td>
                    {owner ? <td data-l="Makléř">{l.broker_name}</td> : null}
                    <td data-l="Portály">
                      <span className="adm-portalnote" data-state={p.state} title={p.title}>
                        <span className="adm-dot" data-state={p.state} />
                        <span>{p.text}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length ? (
            <p className="adm-empty">{all.length ? "Žádný inzerát neodpovídá filtru." : "Zatím tu nemáte žádný inzerát. Začněte tlačítkem Nový inzerát."}</p>
          ) : null}
        </div>
      </main>
    </>
  );
}
