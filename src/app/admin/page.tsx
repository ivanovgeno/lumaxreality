import type { Metadata } from "next";
import Link from "next/link";
import { isOwner, requireUser } from "@/lib/auth";
import { STATUSES, type Status } from "@/lib/codebook";
import { viewingsFor } from "@/lib/finance";
import { pragueTime } from "@/lib/format";
import { allLeads } from "@/lib/leads";
import { allListings } from "@/lib/listings";
import { allExports } from "@/lib/portals";
import { PLATFORMS } from "@/lib/platforms";
import { realisedWithoutDeal } from "@/lib/realise";
import { lastTest, platformState } from "@/lib/settings";
import { allUsers, paperWarnings } from "@/lib/users";
import { AdminNav } from "./AdminNav";
import { IconArrow, IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Přehled · Administrace", robots: { index: false } };

const FEW_PHOTOS = 5;
const cz = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

type Todo = { what: string; note?: string; href: string; bad?: boolean };

export default async function Prehled({ searchParams }: { searchParams: Promise<{ odepreno?: string }> }) {
  const me = await requireUser();
  const owner = isOwner(me);
  const mine = owner ? undefined : me.id;
  const { odepreno } = await searchParams;
  const listings = allListings(mine);
  const offered = listings.filter((l) => l.status === "active" || l.status === "reserved");
  const leads = allLeads(mine).filter((l) => !l.handled);
  const viewings = viewingsFor({ brokerId: mine, upcoming: true }).slice(0, 6);
  const ids = new Set(listings.map((l) => l.id));
  const broken = new Set(allExports().filter((e) => e.state === "error" && ids.has(e.listing_id)).map((e) => e.listing_id));
  const bare = offered.filter((l) => l.images.length < FEW_PHOTOS);
  const short = offered.filter((l) => l.description.trim().length < 200);
  const unpaid = realisedWithoutDeal(mine);
  const recent = [...listings].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6);

  const names = (list: { number: string }[]) => list.slice(0, 6).map((l) => l.number).join(", ") + (list.length > 6 ? " a další" : "");
  const one = (list: { id: number }[], many: string) => (list.length === 1 ? `/admin/inzeraty/${list[0].id}` : many);
  const todo: Todo[] = [];
  if (broken.size) {
    const list = listings.filter((l) => broken.has(l.id));
    todo.push({ what: `${cz(list.length, "inzerát", "inzeráty", "inzerátů")} s chybou na portálu`, note: names(list), href: one(list, owner ? "/admin/propojeni" : "/admin/inzeraty"), bad: true });
  }
  if (owner)
    for (const k of ["sreality", "idnes", "poski", "mail", "meta"] as const) {
      const test = lastTest(k);
      if (platformState(k) === "on" && test && !test.ok) todo.push({ what: `Nefunguje propojení: ${PLATFORMS[k].name}`, note: test.message, href: `/admin/propojeni?otevrit=${k}#${k}`, bad: true });
    }
  for (const u of owner ? allUsers().filter((x) => x.active) : [me])
    for (const w of paperWarnings(u)) todo.push({ what: owner ? `${u.name}: ${w}` : w, href: owner ? `/admin/makleri/${u.id}` : "/admin/ucet", bad: true });
  if (unpaid.length) todo.push({ what: `${cz(unpaid.length, "realizovaná zakázka", "realizované zakázky", "realizovaných zakázek")} bez provize`, note: names(unpaid), href: `${one(unpaid, "/admin/vykon")}${unpaid.length === 1 ? "#obchod" : ""}` });
  if (bare.length) todo.push({ what: `${cz(bare.length, "nabídka má", "nabídky mají", "nabídek má")} méně než ${FEW_PHOTOS} fotek`, note: names(bare), href: one(bare, "/admin/inzeraty?stav=active") });
  if (short.length) todo.push({ what: `${cz(short.length, "nabídka má", "nabídky mají", "nabídek má")} krátký popis`, note: names(short), href: one(short, "/admin/inzeraty?stav=active") });

  const counts = (Object.keys(STATUSES) as Status[]).map((s) => [s, listings.filter((l) => l.status === s).length] as const).filter(([, n]) => n);
  return (
    <>
      <AdminNav active="prehled" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Přehled</h1>
          <div className="adm-actions">
            <Link className="btn btn-line" href="/admin/obchody/novy">
              Zapsat obchod
            </Link>
            <Link className="btn btn-gold" href="/admin/inzeraty/novy">
              <IconPlus /> Nový inzerát
            </Link>
          </div>
        </div>
        {odepreno ? (
          <p className="form-msg adm-gap" data-kind="error" role="alert">
            Tahle část administrace je jen pro majitele a admina.
          </p>
        ) : null}

        <nav className="adm-counts" aria-label="Inzeráty podle stavu">
          {counts.map(([s, n]) => (
            <Link key={s} href={`/admin/inzeraty?stav=${s}`}>
              <strong className="tnum">{n}</strong> {STATUSES[s]}
            </Link>
          ))}
        </nav>

        <div className="adm-dash">
          <div>
          <section className="adm-panel" aria-labelledby="nove-h">
            <header>
              <h2 id="nove-h">Nevyřízené poptávky</h2>
              <Link href="/admin/poptavky">
                Všechny <IconArrow />
              </Link>
            </header>
            {leads.length ? (
              <ul className="adm-lines-list">
                {leads.slice(0, 6).map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/poptavky#p-${l.id}`}>
                      <strong>{l.name}</strong>
                      <span>{l.listing_title ? `${l.listing_number} ${l.listing_title}` : (l.message ?? l.phone ?? l.email)}</span>
                      <time className="tnum">{pragueTime(l.created_at)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adm-none">Všechno je vyřízené.</p>
            )}
          </section>

          <section className="adm-panel" aria-labelledby="posl-h">
            <header>
              <h2 id="posl-h">Naposledy upravené inzeráty</h2>
              <Link href="/admin/inzeraty?razeni=upravene">
                Všechny <IconArrow />
              </Link>
            </header>
            <ul className="adm-lines-list adm-lines-photo">
              {recent.map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/inzeraty/${l.id}`}>
                    {l.images[0] ? <img src={l.images[0].url} alt="" loading="lazy" /> : <span className="adm-noimg" />}
                    <strong>{l.title}</strong>
                    <span>
                      {l.number} · {STATUSES[l.status]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {!recent.length ? <p className="adm-none">Zatím žádný inzerát.</p> : null}
          </section>
          </div>
          <div>
          <section className="adm-panel" aria-labelledby="todo-h">
            <header>
              <h2 id="todo-h">Co doplnit nebo opravit</h2>
            </header>
            {todo.length ? (
              <ul className="adm-lines-list">
                {todo.slice(0, 8).map((x) => (
                  <li key={x.what} data-bad={x.bad ? "true" : undefined}>
                    <Link href={x.href}>
                      <strong>{x.what}</strong>
                      {x.note ? <span>{x.note}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adm-none">Nic nechybí.</p>
            )}
          </section>

          <section className="adm-panel" aria-labelledby="proh-h">
            <header>
              <h2 id="proh-h">Nejbližší prohlídky</h2>
            </header>
            {viewings.length ? (
              <ul className="adm-lines-list">
                {viewings.map((v) => (
                  <li key={v.id}>
                    <Link href={`/admin/prohlidky/${v.id}`}>
                      <strong>{v.client_name}</strong>
                      <span>
                        {v.listing_number} {v.listing_title}
                      </span>
                      {/* typed in local time, so it is shown as it stands */}
                      <time className="tnum">
                        {v.at.slice(0, 10).split("-").reverse().map(Number).join(". ")} {v.at.slice(11, 16)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adm-none">Nic naplánovaného. Prohlídku zapíšete u inzerátu.</p>
            )}
          </section>
          </div>
        </div>
      </main>
    </>
  );
}
