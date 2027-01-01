import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getListing } from "@/lib/listings";
import { exportsOf } from "@/lib/portals";
import { viewsOf } from "@/lib/poski/import";
import { pragueTime } from "@/lib/format";
import { EXPORT_STATES, PORTALS, type PortalKey } from "@/lib/codebook";
import { AdminNav } from "../../AdminNav";
import { ConfirmButton } from "../../ui";
import { deleteListingAction, poskiSourceAction, setStatusAction, syncListingAction } from "../../actions";
import { canEdit, isOwner, requireUser } from "@/lib/auth";
import { allUsers } from "@/lib/users";
import { ListingEditor } from "./ListingEditor";
import { getForecast } from "@/lib/forecast";
import { commissionCzk } from "@/lib/commission";
import { eurRate as todayEurRate } from "@/lib/rates";
import { getUser } from "@/lib/users";
import { CostAddForm, ViewingAddForm } from "../../FinanceForms";
import { DocUploadForm } from "../../DocForms";
import { deleteDocAction } from "../../doc-actions";
import { DOC_ACCEPT, DOC_KINDS, batchSizes, docsForListing, fileSize, receiptsByCost, type Doc } from "@/lib/documents";
import { creditCommissionAction, deleteCostAction, deleteViewingAction, updateViewingAction } from "../../finance-actions";
import { COST_CATEGORIES, DEAL_STATUSES, OUTCOMES, VIEWING_STATUSES, costsFor, dealsFor, money, viewingsFor } from "@/lib/finance";
import { IconExternal, IconSync } from "@/components/icons";

export const dynamic = "force-dynamic";

const FORM_PARTS = [
  ["cast-zaklad", "Základ"],
  ["cast-cena", "Cena"],
  ["cast-lokalita", "Lokalita"],
  ["cast-parametry", "Parametry"],
  ["cast-fotografie", "Fotografie"],
  ["cast-portaly", "Portály"],
  ["cast-makler", "Makléř"],
] as const;
const DEAL_PARTS = [
  ["obchod", "Obchod a provize"],
  ["prohlidky", "Prohlídky"],
  ["naklady", "Náklady"],
  ["doklady", "Doklady"],
] as const;
export const metadata: Metadata = { title: "Inzerát · Administrace", robots: { index: false } };

export default async function EditListing({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ulozeno?: string; stav?: string }>;
}) {
  const me = await requireUser();
  const { id } = await params;
  const { ulozeno, stav } = await searchParams;
  const l = id === "novy" ? null : getListing(Number(id));
  if (id !== "novy" && !l) notFound();
  if (l && !canEdit(me, l)) notFound(); // other brokers' listings do not exist for you
  const owner = isOwner(me);
  const brokers = owner ? allUsers().map((u) => ({ id: u.id, name: u.name, phone: u.phone, active: u.active })) : [];
  const meOpt = { id: me.id, name: me.name, phone: me.phone, active: me.active };
  const exports = l ? exportsOf(l.id) : [];
  const portalViews = l ? viewsOf(l.id) : [];
  const views = l ? viewingsFor({ listingId: l.id }) : [];
  const costs = l ? costsFor({ listingId: l.id }) : [];
  const deals = l ? dealsFor({ listingId: l.id }) : [];
  const docs = l ? docsForListing(l.id) : [];
  const receipts = receiptsByCost(costs.map((c) => c.id));
  const batches = batchSizes(costs.map((c) => c.id));
  const done = views.filter((v) => v.status === "done").length;
  const fc = l ? getForecast(l.id) : null;
  const forecast = fc ? { seller_mode: fc.seller_mode, seller_value: fc.seller_value, buyer_mode: fc.buyer_mode, buyer_value: fc.buyer_value, note: fc.note } : null;
  const rate = await todayEurRate();
  const liveDeal = deals.find((d) => d.status !== "cancelled");
  // realised without a deal: can the expected commission be credited, or what is missing?
  const fcHas = !!fc && !!(fc.seller_value || fc.buyer_value);
  const fcReady =
    !!l && !!fc && fcHas && commissionCzk(fc.seller_mode, fc.seller_value ?? 0, l.price, l.currency, rate) !== null && commissionCzk(fc.buyer_mode, fc.buyer_value ?? 0, l.price, l.currency, rate) !== null;
  const sharePct = (l?.broker_id ? getUser(l.broker_id)?.commission_share : me.commission_share) ?? 50;

  return (
    <>
      <AdminNav active="inzeraty" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/inzeraty">← Všechny inzeráty</Link>
        </p>
        {stav ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            {stav === "reserved"
              ? "Označeno jako rezervované. Na webu je to vidět na kartě i v detailu, na portálech inzerát zůstává."
              : stav === "sold"
                ? `Realizováno. Inzerát zmizel z nabídky, je na stránce Realizováno a stáhl se z portálů. ${
                    liveDeal
                      ? `Provize ${money(liveDeal.gross)} je ve výkonu, makléř ${liveDeal.broker_name}.`
                      : "Provize se do výkonu nepřipsala: doplňte ji v části Obchod a provize."
                  }`
                : stav === "paused"
                  ? "Odloženo. Inzerát zmizel z webu i z portálů, v administraci zůstává."
                  : stav === "cancelled"
                    ? "Storno. Inzerát zmizel z webu i z portálů a jeho očekávaná provize se už nepočítá."
                    : "Zpátky v nabídce jako volné."}
          </p>
        ) : null}
        {ulozeno ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            Uloženo. Stav na portálech je níže.
          </p>
        ) : null}
        {l?.poski_id ? (
          <div className="adm-note" role="note">
            <div>
              <strong>{l.source === "poski" ? "Spravuje se v Poski REAL" : "Převzato z Poski REAL do správy na webu"}</strong>
              <span>
                {l.source === "poski"
                  ? `Texty, cenu, adresu, parametry, fotky a stav měňte v Poski REAL (nabídka ${l.poski_id}). Při dalším načtení se sem přepíšou a úpravy těchto údajů tady by se ztratily. Obchod, provize, náklady, doklady, prohlídky a štítky zůstávají jen tady.`
                  : `Import z Poski tuhle nabídku (${l.poski_id}) nepřepisuje, upravujete ji tady.`}
              </span>
            </div>
            {owner ? (
              <form action={poskiSourceAction}>
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="to" value={l.source === "poski" ? "lumax" : "poski"} />
                <button className="btn btn-line" type="submit">
                  {l.source === "poski" ? "Převzít do správy na webu" : "Vrátit do správy v Poski"}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
        <nav className="adm-jump" aria-label="Části inzerátu">
          {[...FORM_PARTS, ...(l ? DEAL_PARTS : [])].map(([id, t]) => (
            <a key={id} href={`#${id}`}>
              {t}
            </a>
          ))}
        </nav>
        <div className="adm-edit">
          <ListingEditor key={l?.updated_at ?? "novy"} l={l ?? {}} isOwner={owner} me={meOpt} brokers={brokers} forecast={forecast} eurRate={rate} sharePct={sharePct} />
          {l ? (
            <aside className="adm-side">
              <div className="adm-card">
                <h2>Stav zakázky</h2>
                <div className="adm-flow" role="group" aria-label="Stav zakázky">
                  {(
                    [
                      ["active", "Volné", "V nabídce, na webu i na portálech"],
                      ["reserved", "Rezervováno", "Zůstává v nabídce s výrazným štítkem"],
                      ["sold", "Realizováno", "Stáhne se z portálů a provize se připíše do výkonu"],
                      ["paused", "Odloženo", "Jen interně: zmizí z webu i portálů, později obnovíte"],
                      ["cancelled", "Storno", "Jen interně: zakázka padla, zmizí z webu i portálů"],
                    ] as const
                  ).map(([k, label, hint]) => (
                    <form key={k} action={setStatusAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="status" value={k} />
                      <button type="submit" data-state={k} aria-pressed={l.status === k} disabled={l.status === k}>
                        <strong>{label}</strong>
                        <small>{l.status === k ? "Aktuální stav" : hint}</small>
                      </button>
                    </form>
                  ))}
                </div>
                {l.status === "draft" || l.status === "archived" || l.status === "paused" || l.status === "cancelled" ? (
                  <p className="adm-hint">
                    Inzerát je teď{" "}
                    {l.status === "draft" ? "rozpracovaný" : l.status === "archived" ? "v archivu" : l.status === "paused" ? "odložený" : "stornovaný"} a na
                    webu ani na portálech není vidět.
                  </p>
                ) : null}
              </div>
              <div className="adm-card">
                <h2>Portály</h2>
                <ul className="adm-export">
                  {(Object.keys(PORTALS) as PortalKey[]).map((k) => {
                    const e = exports.find((x) => x.portal === k);
                    return (
                      <li key={k}>
                        <span className="adm-dot" data-state={e?.state ?? "none"} />
                        <div>
                          <strong>{PORTALS[k].label}</strong>
                          <span>{e ? EXPORT_STATES[e.state] : "Zatím nesynchronizováno"}</span>
                          {/* older records named the settings of the server here */}
                          {e?.message ? <small>{e.message.replace(/\s*\([A-Z_/ ]+\)/g, "")}</small> : null}
                          {e?.synced_at ? <small className="tnum">{pragueTime(e.synced_at)}</small> : null}
                          {e?.payload ? (
                            <details>
                              <summary>Odeslaná data</summary>
                              <pre>{e.payload.slice(0, 6000)}</pre>
                            </details>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <form action={syncListingAction}>
                  <input type="hidden" name="id" value={l.id} />
                  <button className="btn btn-line" type="submit" style={{ width: "100%" }}>
                    <IconSync /> Synchronizovat znovu
                  </button>
                </form>
              </div>
              {portalViews.length ? (
                <div className="adm-card">
                  <h2>Zobrazení za 30 dní</h2>
                  <dl className="adm-views">
                    {portalViews.map((v) => (
                      <div key={v.portal}>
                        <dt>{v.portal}</dt>
                        <dd className="tnum">{v.views.toLocaleString("cs-CZ")}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
              <div className="adm-card" id="obchod">
                <h2>Obchod a provize</h2>
                {deals.length ? (
                  <ul className="adm-rows">
                    {deals.map((d) => (
                      <li key={d.id}>
                        <Link href={`/admin/obchody/${d.id}`}>
                          <strong>{DEAL_STATUSES[d.status]}</strong>
                          <span className="tnum">{d.signed_at.split("-").reverse().join(". ")}</span>
                        </Link>
                        <dl className="adm-split adm-split-sm tnum">
                          <div>
                            <dt>Čistá provize</dt>
                            <dd>{money(d.net)}</dd>
                          </div>
                          <div data-key="broker">
                            <dt>Makléř</dt>
                            <dd>{money(d.broker_amount)}</dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="adm-hint">
                    {l.status !== "sold"
                      ? "Po přepnutí na Realizováno se očekávaná provize připíše do výkonu sama. Obchod můžete zapsat i dřív, třeba při rezervaci."
                      : fcReady
                        ? "Zakázka je realizovaná, ale její provize ve výkonu chybí."
                        : fcHas
                          ? "Provizi nejde spočítat: chybí cena, nebo se nepodařilo načíst kurz eura. Doplňte ji, nebo zapište obchod ručně."
                          : "Zakázka je realizovaná, ale nemá zadanou provizi. Vyplňte v inzerátu Očekávanou provizi a uložte, nebo zapište obchod ručně."}
                  </p>
                )}
                {l.status === "sold" && !deals.length && fcReady ? (
                  <form action={creditCommissionAction} style={{ marginBottom: 12 }}>
                    <input type="hidden" name="id" value={l.id} />
                    <button className="btn btn-gold" type="submit" style={{ width: "100%" }}>
                      Připsat provizi do výkonu
                    </button>
                  </form>
                ) : null}
                <Link className={l.status === "sold" && !deals.length && fcReady ? "btn btn-line" : "btn btn-gold"} href={`/admin/obchody/novy?inzerat=${l.id}`}>
                  Zapsat obchod
                </Link>
              </div>
              <div className="adm-card" id="prohlidky">
                <h2>
                  Prohlídky <span className="adm-count tnum">{done} proběhlo · {views.length - done} ostatní</span>
                </h2>
                {views.length ? (
                  <ul className="adm-rows">
                    {views.map((v) => (
                      <li key={v.id}>
                        <div>
                          <strong>{v.client_name}</strong>
                          <span className="tnum">
                            {v.at.slice(0, 10).split("-").reverse().join(". ")} {v.at.slice(11, 16)}
                            {v.client_phone ? ` · ${v.client_phone}` : ""}
                          </span>
                        </div>
                        <form action={updateViewingAction} className="adm-inline">
                          <input type="hidden" name="id" value={v.id} />
                          <select name="status" defaultValue={v.status} aria-label="Stav prohlídky">
                            {Object.entries(VIEWING_STATUSES).map(([k, t]) => (
                              <option key={k} value={k}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select name="outcome" defaultValue={v.outcome ?? ""} aria-label="Výsledek">
                            <option value="">Výsledek…</option>
                            {Object.entries(OUTCOMES).map(([k, t]) => (
                              <option key={k} value={k}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <button className="btn btn-line adm-sm" type="submit">
                            Uložit
                          </button>
                        </form>
                        <form action={deleteViewingAction}>
                          <input type="hidden" name="id" value={v.id} />
                          <Link className="adm-x" href={`/admin/prohlidky/${v.id}`} aria-label={`Upravit prohlídku ${v.client_name}`}>
                            Upravit
                          </Link>
                          <ConfirmButton className="adm-x" label={`Smazat prohlídku ${v.client_name}`} ask={`Smazat prohlídku: ${v.client_name}?`}>
                            Smazat
                          </ConfirmButton>
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <details className="adm-add">
                  <summary>Zapsat prohlídku</summary>
                  <ViewingAddForm listingId={l.id} />
                </details>
              </div>
              <div className="adm-card" id="naklady">
                <h2>
                  Náklady <span className="adm-count tnum">{money(costs.reduce((a, c) => a + c.amount, 0))}</span>
                </h2>
                {costs.length ? (
                  <ul className="adm-rows">
                    {costs.map((c) => (
                      <li key={c.id}>
                        <div>
                          <strong>{COST_CATEGORIES[c.category]}</strong>
                          <span className="tnum">
                            {money(c.amount)}
                            {c.vat ? ` + DPH ${money(c.vat)}` : ""} · {c.spent_at.split("-").reverse().join(". ")}
                            {c.deductible ? "" : " · neodečítá se"}
                          </span>
                          {c.supplier || c.invoice_no ? (
                            <small>
                              {[c.supplier, c.invoice_no ? `FA ${c.invoice_no}` : null].filter(Boolean).join(" · ")}
                            </small>
                          ) : null}
                          {c.note ? <small>{c.note}</small> : null}
                          {(receipts[c.id] ?? []).map((d) => (
                            <a key={d.id} className="adm-doclink" href={`/admin/doklady/${d.id}`} target="_blank" rel="noopener">
                              Doklad · {d.file.split(".").pop()?.toUpperCase()}
                            </a>
                          ))}
                          {batches[c.id] > 1 ? <small className="adm-batch">Společný doklad pro {batches[c.id]} položky</small> : null}
                        </div>
                        <form action={deleteCostAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <Link className="adm-x" href={`/admin/naklady/${c.id}`} aria-label={`Upravit náklad ${COST_CATEGORIES[c.category]}`}>
                            Upravit
                          </Link>
                          <ConfirmButton className="adm-x" label={`Smazat náklad ${COST_CATEGORIES[c.category]}`} ask="Smazat náklad i s jeho dokladem?">
                            Smazat
                          </ConfirmButton>
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <details className="adm-add">
                  <summary>Zapsat náklad</summary>
                  <CostAddForm listingId={l.id} />
                </details>
              </div>
              <div className="adm-card" id="doklady">
                <h2>
                  Doklady a smlouvy <span className="adm-count tnum">{docs.length || ""}</span>
                </h2>
                <p className="adm-hint">Neveřejné. Vidí je jen majitel, admin a makléř zakázky.</p>
                {docs.length ? (
                  <ul className="adm-rows adm-docs">
                    {docs.map((d) => (
                      <DocRow key={d.id} d={d} />
                    ))}
                  </ul>
                ) : null}
                <details className="adm-add" open={!docs.length}>
                  <summary>Nahrát doklad nebo smlouvu</summary>
                  <DocUploadForm listingId={l.id} kinds={DOC_KINDS} accept={DOC_ACCEPT} />
                </details>
              </div>
              <div className="adm-card">
                <h2>Na webu</h2>
                {l.status === "active" ? (
                  <Link className="link-arrow" href={`/nemovitost/${l.slug}`} target="_blank">
                    Otevřít inzerát <IconExternal />
                  </Link>
                ) : (
                  <p className="adm-hint">
                    {l.status === "reserved"
                      ? "Rezervovaná nemovitost je v nabídce vidět, ale inzerát se návštěvníkům neotevře."
                      : l.status === "sold"
                        ? "Nemovitost je na stránce Realizováno i na mapě, bez ceny a bez detailu."
                        : "Nemovitost teď na webu není."}
                  </p>
                )}
              </div>
              <div className="adm-card">
                <h2>Smazat</h2>
                <p className="adm-hint">Inzerát se stáhne ze všech portálů a smaže. Pokud jen skončil, přepněte ho raději na Prodáno.</p>
                <form action={deleteListingAction}>
                  <input type="hidden" name="id" value={l.id} />
                  <ConfirmButton className="btn btn-line adm-danger" ask={`Opravdu smazat inzerát ${l.number} ${l.title}? Smažou se i jeho doklady. Vrátit to nejde.`}>
                    Smazat inzerát
                  </ConfirmButton>
                </form>
              </div>
            </aside>
          ) : null}
        </div>
      </main>
    </>
  );
}

function DocRow({ d }: { d: Doc }) {
  const ext = d.file.split(".").pop()?.toUpperCase();
  return (
    <li>
      <span className="adm-doc-ext" aria-hidden="true">
        {ext}
      </span>
      <div>
        <a href={`/admin/doklady/${d.id}`} target="_blank" rel="noopener">
          <strong>{d.title}</strong>
        </a>
        <span>{DOC_KINDS[d.kind] ?? d.kind}</span>
        <small className="tnum">
          {d.created_at.slice(0, 10).split("-").reverse().join(". ")} · {fileSize(d.size)} · {d.uploader_name} ·{" "}
          <a href={`/admin/doklady/${d.id}?stahnout`}>Stáhnout</a>
        </small>
      </div>
      <form action={deleteDocAction}>
        <input type="hidden" name="id" value={d.id} />
        <ConfirmButton className="adm-x" label={`Smazat ${d.title}`} ask={`Smazat doklad ${d.title}?`}>
          Smazat
        </ConfirmButton>
      </form>
    </li>
  );
}
