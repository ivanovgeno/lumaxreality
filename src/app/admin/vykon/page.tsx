import type { Metadata } from "next";
import Link from "next/link";
import { isOwner, requireUser } from "@/lib/auth";
import { allListings } from "@/lib/listings";
import { allUsers } from "@/lib/users";
import {
  COST_CATEGORIES,
  DEAL_STATUSES,
  PERIODS,
  costsByCategory,
  costsFor,
  dealsFor,
  monthlySeries,
  money,
  periodRange,
  scorecards,
  today,
  viewingsFor,
  type Period,
  type Scorecard,
} from "@/lib/finance";
import { AdminNav } from "../AdminNav";
import { ConfirmButton } from "../ui";
import { batchSizes, receiptsByCost } from "@/lib/documents";
import { BrokerBars, CostBars, MonthlyChart } from "../Charts";
import { CostAddForm } from "../FinanceForms";
import { deleteCostAction, payoutAction } from "../finance-actions";
import { IconPlus } from "@/components/icons";
import { forecastRows } from "@/lib/forecast";
import { realisedWithoutDeal } from "@/lib/realise";
import { eurRate } from "@/lib/rates";
import { STATUSES } from "@/lib/codebook";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Výkon a provize · Administrace", robots: { index: false } };

const date = (s: string) => s.slice(0, 10).split("-").reverse().join(". ");

function total(cards: Scorecard[]): Scorecard {
  const keys = ["active_listings", "viewings_done", "viewings_planned", "deals", "gross", "deal_costs", "net", "broker_amount", "office_amount", "paid_out", "to_pay", "costs_total", "overhead"] as const;
  const t = { broker_id: 0, broker_name: "Celkem", share_pct: 0 } as Scorecard;
  for (const k of keys) t[k] = cards.reduce((a, c) => a + c[k], 0);
  return t;
}

export default async function Vykon({ searchParams }: { searchParams: Promise<{ obdobi?: string; makler?: string }> }) {
  const me = await requireUser();
  const owner = isOwner(me);
  const sp = await searchParams;
  const period = (sp.obdobi && sp.obdobi in PERIODS ? sp.obdobi : "mesic") as Period;
  const range = periodRange(period);
  const brokerId = owner ? Number(sp.makler) || undefined : me.id;
  const filter = { ...range, brokerId };

  const cards = scorecards(filter);
  const sum = brokerId ? cards[0] ?? total([]) : total(cards);
  const deals = dealsFor(filter);
  const costs = costsFor(filter);
  const receipts = receiptsByCost(costs.map((c) => c.id));
  const batches = batchSizes(costs.map((c) => c.id));
  const series = monthlySeries(brokerId);
  const byCategory = costsByCategory(filter);
  const year = series.reduce((a, p) => ({ broker: a.broker + p.broker, office: a.office + p.office, costs: a.costs + p.costs }), { broker: 0, office: 0, costs: 0 });
  const upcoming = viewingsFor({ brokerId, from: today(), upcoming: true }).slice(0, 12);
  const users = owner ? allUsers() : [];
  const myListings = allListings(owner ? undefined : me.id)
    .filter((l) => l.status !== "archived")
    .map((l) => ({ id: l.id, label: `${l.number} · ${l.title.length > 50 ? l.title.slice(0, 48) + "…" : l.title}` }));
  const q = (p: Period) => `/admin/vykon?obdobi=${p}${owner && brokerId ? `&makler=${brokerId}` : ""}`;
  const personal = !!brokerId;
  const expected = forecastRows(brokerId, await eurRate());
  const missing = realisedWithoutDeal(brokerId);
  const exp = expected.reduce((a, r) => ({ gross: a.gross + r.gross, net: a.net + r.net, broker: a.broker + r.broker_amount, office: a.office + r.office_amount }), { gross: 0, net: 0, broker: 0, office: 0 });

  return (
    <>
      <AdminNav active="vykon" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>{owner && !brokerId ? "Výkon kanceláře" : owner ? `Výkon: ${sum.broker_name}` : "Můj výkon a provize"}</h1>
          <div className="adm-actions">
            <Link className="btn btn-gold" href="/admin/obchody/novy">
              <IconPlus /> Zapsat obchod
            </Link>
          </div>
        </div>

        <div className="adm-filter">
          <nav className="adm-tabs" aria-label="Období">
            {(Object.keys(PERIODS) as Period[]).map((p) => (
              <Link key={p} href={q(p)} aria-current={p === period ? "page" : undefined}>
                {PERIODS[p]}
              </Link>
            ))}
          </nav>
          {owner ? (
            <form className="adm-inline" action="/admin/vykon">
              <input type="hidden" name="obdobi" value={period} />
              <select className="input" name="makler" defaultValue={brokerId ?? ""} aria-label="Makléř">
                <option value="">Všichni makléři</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                    {u.active ? "" : " (vypnutý)"}
                  </option>
                ))}
              </select>
              <button className="btn btn-line" type="submit">
                Zobrazit
              </button>
            </form>
          ) : null}
        </div>
        <p className="adm-hint adm-range tnum">
          {range.from ? `${date(range.from)} – ${date(range.to!)}` : "Za celou dobu evidence"} · obchody podle data rezervace/smlouvy, částky bez DPH
        </p>

        {missing.length ? (
          <div className="adm-note" role="note">
            <div>
              <strong>Realizované zakázky, jejichž provize tu chybí</strong>
              {missing.map((l) => (
                <Link key={l.id} className="link-arrow" href={`/admin/inzeraty/${l.id}#obchod`}>
                  {l.number} · {l.title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <dl className="adm-kpis tnum">
          <div>
            <dt>Provize celkem</dt>
            <dd>{money(sum.gross)}</dd>
            <small>{sum.deals} {sum.deals === 1 ? "obchod" : sum.deals >= 2 && sum.deals <= 4 ? "obchody" : "obchodů"}</small>
          </div>
          <div>
            <dt>Čistá provize</dt>
            <dd>{money(sum.net)}</dd>
            <small>po odečtu nákladů zakázek {money(sum.deal_costs)}</small>
          </div>
          <div data-key="broker">
            <dt>{personal ? `Podíl makléře (${sum.share_pct} %)` : "Podíly makléřů"}</dt>
            <dd>{money(sum.broker_amount)}</dd>
            <small>
              k vyplacení {money(sum.to_pay)} · vyplaceno {money(sum.paid_out)}
            </small>
          </div>
          <div>
            <dt>Kanceláři</dt>
            <dd>{money(sum.office_amount)}</dd>
            <small>režijní náklady {money(sum.overhead)}</small>
          </div>
          <div>
            <dt>Prohlídky</dt>
            <dd>{sum.viewings_done}</dd>
            <small>proběhlo · naplánováno {sum.viewings_planned}</small>
          </div>
          <div>
            <dt>Aktivní zakázky</dt>
            <dd>{sum.active_listings}</dd>
            <small>v nabídce teď</small>
          </div>
          <div>
            <dt>Náklady celkem</dt>
            <dd>{money(sum.costs_total)}</dd>
            <small>zapsané v období</small>
          </div>
          <div>
            <dt>Provize na prohlídku</dt>
            <dd>{sum.viewings_done ? money(sum.net / sum.viewings_done) : "–"}</dd>
            <small>čistá provize / proběhlé prohlídky</small>
          </div>
        </dl>

        <section className="adm-sec adm-expected" aria-labelledby="ocek-h">
          <div className="viz-head">
            <h2 id="ocek-h">
              Očekávaný výdělek <span className="adm-tag">zatím nepotvrzeno</span>
            </h2>
            <p className="adm-hint">
              Z rozjednaných zakázek, u kterých je v inzerátu zadaná očekávaná provize a ještě nemají zapsaný obchod. Do výsledků výše se
              nepočítá. Platí pro dnešek, ne pro vybrané období.
            </p>
          </div>
          {expected.length ? (
            <>
              <dl className="adm-kpis adm-kpis-expected tnum">
                <div>
                  <dt>Očekávaná provize</dt>
                  <dd>{money(exp.gross)}</dd>
                  <small>
                    {expected.length} {expected.length === 1 ? "zakázka" : expected.length <= 4 ? "zakázky" : "zakázek"}
                  </small>
                </div>
                <div>
                  <dt>Po odečtu nákladů</dt>
                  <dd>{money(exp.net)}</dd>
                  <small>náklady už zapsané u zakázek</small>
                </div>
                <div data-key="broker">
                  <dt>{personal ? "Očekávaný podíl makléře" : "Očekávané podíly makléřů"}</dt>
                  <dd>{money(exp.broker)}</dd>
                  <small>podle dnešního podílu makléře</small>
                </div>
                <div>
                  <dt>Očekávaně kanceláři</dt>
                  <dd>{money(exp.office)}</dd>
                  <small>zbytek po podílu makléře</small>
                </div>
              </dl>
              <div className="adm-table-wrap">
                <table className="adm-table tnum">
                  <thead>
                    <tr>
                      <th scope="col">Zakázka</th>
                      <th scope="col">Stav</th>
                      {!personal ? <th scope="col">Makléř</th> : null}
                      <th scope="col" className="r">Provize</th>
                      <th scope="col" className="r">Náklady</th>
                      <th scope="col" className="r">Makléři</th>
                      <th scope="col" className="r">Kanceláři</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expected.map((r) => (
                      <tr key={r.listing.id}>
                        <td>
                          <Link href={`/admin/inzeraty/${r.listing.id}`}>
                            {r.listing.number} · {r.listing.title.length > 46 ? r.listing.title.slice(0, 44) + "…" : r.listing.title}
                          </Link>
                          {r.incomplete ? <small className="adm-hint"> · doplňte cenu nebo kurz, částka je neúplná</small> : null}
                        </td>
                        <td>
                          <span className="adm-status" data-status={r.listing.status}>
                            {STATUSES[r.listing.status]}
                          </span>
                        </td>
                        {!personal ? <td>{r.listing.broker_name}</td> : null}
                        <td className="r">{money(r.gross)}</td>
                        <td className="r">{r.costs ? `−${money(r.costs)}` : "–"}</td>
                        <td className="r">
                          {money(r.broker_amount)} <small className="adm-hint">({r.share_pct} %)</small>
                        </td>
                        <td className="r">{money(r.office_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="adm-empty">
              Zatím nic. Očekávanou provizi zadáte v inzerátu v sekci <strong>Očekávaná provize</strong>.
            </p>
          )}
        </section>

        <section className="adm-sec viz-sec" aria-labelledby="graf-h">
          <div className="viz-head">
            <h2 id="graf-h">Výdělek a náklady po měsících</h2>
            <p className="adm-hint tnum">
              Posledních 12 měsíců · {personal ? (owner ? "makléř" : "vy") : "celá kancelář"}: makléřům {money(year.broker)}, kanceláři {money(year.office)}, náklady{" "}
              {money(year.costs)}
            </p>
          </div>
          <MonthlyChart points={series} brokerLabel={personal && !owner ? "Můj podíl" : "Podíl makléře"} />
        </section>

        <div className={owner && !brokerId ? "viz-two" : undefined}>
          <section className="adm-sec viz-sec" aria-labelledby="druhy-h">
            <div className="viz-head">
              <h2 id="druhy-h">Kam jdou náklady</h2>
              <p className="adm-hint">{PERIODS[period]} · podle druhu</p>
            </div>
            <CostBars rows={byCategory} />
          </section>
          {owner && !brokerId ? (
            <section className="adm-sec viz-sec" aria-labelledby="mgraf-h">
              <div className="viz-head">
                <h2 id="mgraf-h">Výdělek podle makléřů</h2>
                <p className="adm-hint">{PERIODS[period]} · čistá provize rozdělená na makléře a kancelář</p>
              </div>
              <BrokerBars
                rows={cards.map((c) => ({ id: c.broker_id, name: c.broker_name, broker: c.broker_amount, office: c.office_amount, costs: c.costs_total, deals: c.deals }))}
              />
            </section>
          ) : null}
        </div>

        {owner && !brokerId ? (
          <section className="adm-sec" aria-labelledby="makleri-h">
            <h2 id="makleri-h">Podle makléřů</h2>
            <div className="adm-table-wrap">
              <table className="adm-table adm-num tnum">
                <thead>
                  <tr>
                    <th scope="col">Makléř</th>
                    <th scope="col" className="r">Zakázky</th>
                    <th scope="col" className="r">Prohlídky</th>
                    <th scope="col" className="r">Obchody</th>
                    <th scope="col" className="r">Provize</th>
                    <th scope="col" className="r">Náklady</th>
                    <th scope="col" className="r">Čistá</th>
                    <th scope="col" className="r">Makléři</th>
                    <th scope="col" className="r">Kanceláři</th>
                    <th scope="col" className="r">K vyplacení</th>
                  </tr>
                </thead>
                <tbody>
                  {[...cards, sum].map((c) => (
                    <tr key={c.broker_id} data-total={c.broker_id === 0 ? "true" : undefined}>
                      <td>
                        {c.broker_id ? (
                          <Link href={`/admin/vykon?obdobi=${period}&makler=${c.broker_id}`}>
                            {c.broker_name} <span className="adm-hint">{c.share_pct} %</span>
                          </Link>
                        ) : (
                          c.broker_name
                        )}
                      </td>
                      <td className="r">{c.active_listings}</td>
                      <td className="r">{c.viewings_done}</td>
                      <td className="r">{c.deals}</td>
                      <td className="r">{money(c.gross)}</td>
                      <td className="r">{money(c.costs_total)}</td>
                      <td className="r">{money(c.net)}</td>
                      <td className="r">{money(c.broker_amount)}</td>
                      <td className="r">{money(c.office_amount)}</td>
                      <td className="r">{money(c.to_pay)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="adm-sec" aria-labelledby="obchody-h">
          <h2 id="obchody-h">Obchody</h2>
          {deals.length ? (
            <div className="adm-table-wrap">
              <table className="adm-table adm-num tnum">
                <thead>
                  <tr>
                    <th scope="col">Datum</th>
                    <th scope="col">Obchod</th>
                    {owner && !brokerId ? <th scope="col">Makléř</th> : null}
                    <th scope="col">Stav</th>
                    <th scope="col" className="r">Provize</th>
                    <th scope="col" className="r">Náklady</th>
                    <th scope="col" className="r">Čistá</th>
                    <th scope="col" className="r">Makléř</th>
                    <th scope="col" className="r">Kancelář</th>
                    {owner ? <th scope="col"><span className="sr-only">Akce</span></th> : null}
                  </tr>
                </thead>
                <tbody>
                  {deals.map((d) => (
                    <tr key={d.id} data-cancelled={d.status === "cancelled" ? "true" : undefined}>
                      <td>{date(d.signed_at)}</td>
                      <td>
                        <Link href={`/admin/obchody/${d.id}`} className="adm-deal">
                          {d.listing_number ? <span className="adm-hint">{d.listing_number}</span> : null} {d.title}
                        </Link>
                      </td>
                      {owner && !brokerId ? <td>{d.broker_name}</td> : null}
                      <td>
                        <span className="adm-status" data-status={d.status}>
                          {DEAL_STATUSES[d.status]}
                        </span>
                      </td>
                      <td className="r">{money(d.gross)}</td>
                      <td className="r">{money(d.costs)}</td>
                      <td className="r">{money(d.net)}</td>
                      <td className="r">
                        {money(d.broker_amount)} <span className="adm-hint">{d.share_pct} %</span>
                      </td>
                      <td className="r">{money(d.office_amount)}</td>
                      {owner ? (
                        <td>
                          {d.status === "paid" ? (
                            <form action={payoutAction}>
                              <input type="hidden" name="id" value={d.id} />
                              <button className="btn btn-line adm-sm" type="submit">
                                Vyplaceno
                              </button>
                            </form>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="adm-empty">V tomhle období není zapsaný žádný obchod.</p>
          )}
        </section>

        <div className="adm-edit">
          <section className="adm-sec" aria-labelledby="naklady-h">
            <div className="adm-sec-head">
              <h2 id="naklady-h">Náklady v období</h2>
              <div className="adm-export" role="group" aria-label="Export pro účetní">
                <span className="adm-hint">Pro účetní · {PERIODS[period].toLowerCase()}</span>
                <a className="btn btn-line btn-sm" href={`/admin/export/naklady?obdobi=${period}${owner && brokerId ? `&makler=${brokerId}` : ""}`} download>
                  Tabulka pro Excel
                </a>
                <a className="btn btn-gold btn-sm" href={`/admin/export/naklady?format=zip&obdobi=${period}${owner && brokerId ? `&makler=${brokerId}` : ""}`} download>
                  ZIP i s doklady
                </a>
              </div>
            </div>
            {costs.length ? (
              <p className="adm-hint tnum adm-vatline">
                Základ {money(costs.reduce((a, c) => a + c.amount, 0))} · DPH {money(costs.reduce((a, c) => a + (c.vat ?? 0), 0))} · celkem s DPH{" "}
                {money(costs.reduce((a, c) => a + c.amount + (c.vat ?? 0), 0))}
                {costs.some((c) => !(receipts[c.id] ?? []).length) ? ` · bez dokladu: ${costs.filter((c) => !(receipts[c.id] ?? []).length).length}` : ""}
              </p>
            ) : null}
            {costs.length ? (
              <div className="adm-table-wrap">
                <table className="adm-table tnum adm-costs">
                  <thead>
                    <tr>
                      <th scope="col">Datum</th>
                      <th scope="col">Druh</th>
                      <th scope="col">Zakázka</th>
                      {owner && !brokerId ? <th scope="col">Makléř</th> : null}
                      <th scope="col" className="r">Základ</th>
                      <th scope="col" className="r">DPH</th>
                      <th scope="col" className="r">S DPH</th>
                      <th scope="col"><span className="sr-only">Akce</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {costs.map((c) => (
                      <tr key={c.id}>
                        <td>{date(c.spent_at)}</td>
                        <td>
                          {COST_CATEGORIES[c.category]}
                          <small className="adm-hint adm-costs-meta">
                            {[c.supplier, c.invoice_no ? `FA ${c.invoice_no}` : null, c.note].filter(Boolean).join(" · ")}
                          </small>
                          {(receipts[c.id] ?? []).map((d) => (
                            <a key={d.id} className="adm-doclink" href={`/admin/doklady/${d.id}`} target="_blank" rel="noopener">
                              doklad
                            </a>
                          ))}
                          {batches[c.id] > 1 ? <small className="adm-hint"> 1 doklad, {batches[c.id]} položky</small> : null}
                          {!(receipts[c.id] ?? []).length ? <small className="adm-nodoc">bez dokladu</small> : null}
                        </td>
                        <td>
                          {c.listing_id ? (
                            <Link href={`/admin/inzeraty/${c.listing_id}#naklady`}>{c.listing_number}</Link>
                          ) : (
                            <span className="adm-hint">režie</span>
                          )}
                          {c.listing_id && !c.deductible ? <span className="adm-hint"> · neodečítá se</span> : null}
                        </td>
                        {owner && !brokerId ? <td>{c.broker_name}</td> : null}
                        <td className="r">{money(c.amount)}</td>
                        <td className="r">{c.vat ? money(c.vat) : <span className="adm-hint">{c.vat_rate ? "0 Kč" : "–"}</span>}</td>
                        <td className="r">{money(c.amount + (c.vat ?? 0))}</td>
                        <td>
                          <form action={deleteCostAction}>
                            <input type="hidden" name="id" value={c.id} />
                            <Link className="adm-x" href={`/admin/naklady/${c.id}`} aria-label={`Upravit náklad ${COST_CATEGORIES[c.category]}`}>
                              Upravit
                            </Link>
                            <ConfirmButton className="adm-x" label={`Smazat náklad ${COST_CATEGORIES[c.category]}`} ask="Smazat náklad i s jeho dokladem?">
                              Smazat
                            </ConfirmButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="adm-empty">Žádné náklady v tomhle období.</p>
            )}
          </section>
          <aside className="adm-side">
            <div className="adm-card">
              <h2>Zapsat náklad</h2>
              <CostAddForm
                listings={myListings}
                brokers={owner ? users.filter((u) => u.active).map((u) => ({ id: u.id, label: u.name })) : undefined}
              />
            </div>
            <div className="adm-card">
              <h2>Nejbližší prohlídky</h2>
              {upcoming.length ? (
                <ul className="adm-rows">
                  {upcoming.map((v) => (
                    <li key={v.id}>
                      <Link href={`/admin/inzeraty/${v.listing_id}#prohlidky`}>
                        <strong>
                          {date(v.at)} {v.at.slice(11, 16)} · {v.client_name}
                        </strong>
                        <span>
                          {v.listing_number} {v.listing_title}
                          {owner && !brokerId ? ` · ${v.broker_name}` : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="adm-hint">Nic naplánovaného. Prohlídky se zapisují u inzerátu.</p>
              )}
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
