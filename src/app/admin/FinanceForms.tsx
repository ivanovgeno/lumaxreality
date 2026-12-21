"use client";

import { COST_CATEGORIES, VAT_LABEL, VAT_RATES, splitVat, type VatRate } from "@/lib/cost-categories";
import { useActionState, useState } from "react";
import { addCostAction, addViewingAction, saveDealAction, type FinState } from "./finance-actions";
import { commissionCzk, MODES, needsRate, type CommissionMode, type PriceCurrency } from "@/lib/commission";

const COSTS = COST_CATEGORIES;
const DEAL_STATUS = {
  reserved: "Rezervace",
  signed: "Smlouva podepsána",
  paid: "Provize uhrazena",
  payout: "Vyplaceno makléři",
  cancelled: "Zrušeno",
};

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const kc = (n: number) => `${nf.format(Math.round(n))} Kč`;
const parse = (s: string) => {
  const n = Number(s.replace(/[\s ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const todayIso = () => new Date().toISOString().slice(0, 10);

function Msg({ s }: { s: FinState }) {
  if (!s) return null;
  return (
    <p className="form-msg" data-kind={s.error ? "error" : "ok"} role={s.error ? "alert" : "status"}>
      {s.error ?? s.ok}
    </p>
  );
}

export type Opt = { id: number; label: string; price?: number | null; currency?: string };

/* ---------- viewing ---------- */

export function ViewingAddForm({ listingId }: { listingId: number }) {
  const [state, action, pending] = useActionState<FinState, FormData>(addViewingAction, null);
  return (
    <form action={action} className="adm-mini form" key={state?.n ?? 0}>
      <input type="hidden" name="listing_id" value={listingId} />
      <label className="field-l">
        <span>Kdy</span>
        <input type="datetime-local" name="at" required />
      </label>
      <label className="field-l">
        <span>Klient</span>
        <input name="client_name" required autoComplete="off" />
      </label>
      <label className="field-l">
        <span>Telefon</span>
        <input name="client_phone" type="tel" autoComplete="off" />
      </label>
      <label className="field-l">
        <span>Stav</span>
        <select name="status" defaultValue="planned">
          <option value="planned">Naplánováno</option>
          <option value="done">Už proběhla</option>
        </select>
      </label>
      <Msg s={state} />
      <button className="btn btn-line" type="submit" disabled={pending}>
        {pending ? "Zapisuji…" : "Zapsat prohlídku"}
      </button>
    </form>
  );
}

/* ---------- cost ---------- */

export function CostAddForm({ listingId, listings, brokers }: { listingId?: number; listings?: Opt[]; brokers?: Opt[] }) {
  const [state, action, pending] = useActionState<FinState, FormData>(addCostAction, null);
  const [onListing, setOnListing] = useState(!!listingId);
  return (
    <form action={action} className="adm-mini form" key={state?.n ?? 0}>
      {listingId ? <input type="hidden" name="listing_id" value={listingId} /> : null}
      {!listingId && listings ? (
        <label className="field-l">
          <span>Zakázka</span>
          <select name="listing_id" defaultValue="" onChange={(e) => setOnListing(!!e.target.value)}>
            <option value="">Režie, bez zakázky</option>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {!listingId && brokers && !onListing ? (
        <label className="field-l">
          <span>Makléř</span>
          <select name="broker_id">
            {brokers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <CostLines />
      <div className="adm-grid2">
        <label className="field-l">
          <span>Dodavatel</span>
          <input name="supplier" autoComplete="off" placeholder="Firma nebo jméno" />
        </label>
        <label className="field-l">
          <span>Číslo faktury</span>
          <input name="invoice_no" autoComplete="off" className="tnum" />
        </label>
      </div>
      <label className="field-l">
        <span>Datum na dokladu</span>
        <input name="spent_at" type="date" defaultValue={todayIso()} required />
      </label>
      <label className="field-l">
        <span>Poznámka</span>
        <input name="note" autoComplete="off" />
      </label>
      <label className="field-l">
        <span>Doklad (faktura, účtenka), nepovinné</span>
        <input name="receipt" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx" className="adm-file" />
      </label>
      {onListing ? (
        <label className="adm-check">
          <input type="checkbox" name="deductible" defaultChecked /> Odečíst z provize před rozdělením
        </label>
      ) : null}
      <Msg s={state} />
      <button className="btn btn-line" type="submit" disabled={pending}>
        {pending ? "Zapisuji…" : "Zapsat náklad"}
      </button>
    </form>
  );
}

/** Services billed on one invoice: each line keeps its own category and amount, the date, note and receipt are shared. */
function CostLines() {
  const [lines, setLines] = useState([{ key: 0, amount: "", rate: 21 as VatRate }]);
  const [next, setNext] = useState(1);
  const [withVat, setWithVat] = useState(true); // invoices are usually read off as the total to pay
  const many = lines.length > 1;
  const num = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
  const sum = lines.reduce(
    (a, l) => {
      const { base, vat } = splitVat(num(l.amount), l.rate, withVat);
      return { base: a.base + base, vat: a.vat + vat };
    },
    { base: 0, vat: 0 },
  );
  const fmt = (n: number) => `${new Intl.NumberFormat("cs-CZ").format(Math.round(n))} Kč`;
  const patch = (key: number, p: Partial<(typeof lines)[number]>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  return (
    <fieldset className="adm-lines">
      <legend>{many ? `Položky dokladu (${lines.length})` : "Náklad"}</legend>
      <div className="adm-seg adm-vatmode" role="radiogroup" aria-label="Jak zadávám částky">
        <label>
          <input type="radio" name="vat_mode" value="gross" checked={withVat} onChange={() => setWithVat(true)} />
          <span>Částky s DPH</span>
        </label>
        <label>
          <input type="radio" name="vat_mode" value="net" checked={!withVat} onChange={() => setWithVat(false)} />
          <span>Bez DPH (základ)</span>
        </label>
      </div>
      {lines.map((line, i) => (
        <div className="adm-line adm-line-vat" key={line.key}>
          <label className="field-l adm-line-cat">
            <span>{many ? `Druh ${i + 1}` : "Druh"}</span>
            <select name="category" defaultValue={i === 0 ? "ads" : "legal"}>
              {Object.entries(COSTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field-l">
            <span>{withVat ? "Částka s DPH" : "Základ v Kč"}</span>
            <input name="amount" inputMode="decimal" required={i === 0} className="tnum" value={line.amount} onChange={(e) => patch(line.key, { amount: e.target.value })} />
          </label>
          <label className="field-l">
            <span>Sazba DPH</span>
            <select name="vat_rate" value={line.rate} onChange={(e) => patch(line.key, { rate: Number(e.target.value) as VatRate })}>
              {VAT_RATES.map((r) => (
                <option key={r} value={r}>
                  {VAT_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          {many ? (
            <button type="button" className="adm-x" aria-label={`Odebrat položku ${i + 1}`} onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}>
              Odebrat
            </button>
          ) : null}
        </div>
      ))}
      <div className="adm-lines-foot">
        <button
          type="button"
          className="adm-linkbtn"
          onClick={() => {
            setLines((ls) => [...ls, { key: next, amount: "", rate: ls[ls.length - 1]?.rate ?? 21 }]);
            setNext((n) => n + 1);
          }}
        >
          + Další služba z téhož dokladu
        </button>
      </div>
      {sum.base ? (
        <dl className="adm-vatsum tnum" aria-live="polite">
          <div>
            <dt>Základ</dt>
            <dd>{fmt(sum.base)}</dd>
          </div>
          <div>
            <dt>DPH</dt>
            <dd>{fmt(sum.vat)}</dd>
          </div>
          <div>
            <dt>Celkem s DPH</dt>
            <dd>{fmt(sum.base + sum.vat)}</dd>
          </div>
        </dl>
      ) : null}
    </fieldset>
  );
}

/* ---------- deal ---------- */

function CommissionField({
  side,
  label,
  mode,
  setMode,
  value,
  setValue,
  czk,
  priceMissing,
}: {
  side: "seller" | "buyer";
  label: string;
  mode: CommissionMode;
  setMode: (m: CommissionMode) => void;
  value: string;
  setValue: (v: string) => void;
  czk: number | null;
  priceMissing: boolean;
}) {
  return (
    <fieldset className="adm-commission">
      <legend>{label}</legend>
      <div className="adm-cm-row">
      <div className="adm-seg" role="radiogroup" aria-label={`${label}: zadat jako`}>
        {(Object.keys(MODES) as CommissionMode[]).map((m) => (
          <label key={m}>
            <input type="radio" name={`${side}_mode`} value={m} checked={mode === m} onChange={() => setMode(m)} />
            <span>{MODES[m]}</span>
          </label>
        ))}
      </div>
      <span className="adm-money">
        <input
          name={`${side}_value`}
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="tnum"
          aria-label={`${label} (${MODES[mode]})`}
          placeholder={mode === "pct" ? "např. 3" : mode === "eur" ? "např. 5 000" : "např. 120 000"}
        />
        <span className="adm-unit">{mode === "pct" ? "%" : mode === "eur" ? "€" : "Kč"}</span>
      </span>
      </div>
      <output className="adm-hint tnum">
        {!parse(value)
          ? "Bez provize z této strany"
          : czk === null
            ? mode === "pct" && priceMissing
              ? "Doplňte sjednanou cenu"
              : "Doplňte kurz eura"
            : mode === "czk"
              ? null
              : `= ${kc(czk)}`}
      </output>
    </fieldset>
  );
}

export type DealDraft = {
  id?: number;
  broker_id?: number;
  listing_id?: number | null;
  title?: string;
  kind?: string;
  status?: string;
  price?: number | null;
  commission_seller?: number;
  commission_buyer?: number;
  seller_mode?: CommissionMode;
  seller_value?: number | null;
  buyer_mode?: CommissionMode;
  buyer_value?: number | null;
  price_currency?: PriceCurrency;
  eur_rate?: number | null;
  share_pct?: number;
  client?: string | null;
  signed_at?: string;
  paid_at?: string | null;
  payout_at?: string | null;
  note?: string | null;
};

export function DealForm({
  d,
  isOwner,
  listings,
  brokers,
  costsByListing,
  myShare,
  locked,
  todayRate,
}: {
  d: DealDraft;
  isOwner: boolean;
  listings: Opt[];
  brokers: (Opt & { share: number })[];
  costsByListing: Record<number, number>;
  myShare: number;
  locked: boolean;
  todayRate: number | null;
}) {
  const [state, action, pending] = useActionState<FinState, FormData>(saveDealAction, null);
  const [listing, setListing] = useState(d.listing_id ? String(d.listing_id) : "");
  const startListing = listings.find((l) => l.id === d.listing_id);
  const [price, setPrice] = useState(String(d.price ?? (d.id ? "" : startListing?.price ?? "")));
  const [priceCur, setPriceCur] = useState<PriceCurrency>(d.price_currency ?? (startListing?.currency === "EUR" ? "EUR" : "CZK"));
  const [sellerMode, setSellerMode] = useState<CommissionMode>(d.seller_mode ?? "czk");
  const [sellerVal, setSellerVal] = useState(String(d.seller_value ?? d.commission_seller ?? ""));
  const [buyerMode, setBuyerMode] = useState<CommissionMode>(d.buyer_mode ?? "czk");
  const [buyerVal, setBuyerVal] = useState(String(d.buyer_value ?? (d.commission_buyer || "")));
  const [rate, setRate] = useState(String(d.eur_rate ?? todayRate ?? "").replace(".", ","));
  const [broker, setBroker] = useState(String(d.broker_id ?? brokers[0]?.id ?? ""));
  const initialShare = d.share_pct ?? (isOwner ? brokers.find((b) => String(b.id) === broker)?.share ?? 50 : myShare);
  const [share, setShare] = useState(String(initialShare));
  const [status, setStatus] = useState(d.status ?? "reserved");

  const rateN = parse(rate) || null;
  const priceN = parse(price) || null;
  const sellerCzk = commissionCzk(sellerMode, parse(sellerVal), priceN, priceCur, rateN);
  const buyerCzk = commissionCzk(buyerMode, parse(buyerVal), priceN, priceCur, rateN);
  const showRate = needsRate(sellerMode, priceCur) || needsRate(buyerMode, priceCur);
  const gross = (sellerCzk ?? 0) + (buyerCzk ?? 0);
  const costs = listing ? costsByListing[Number(listing)] ?? 0 : 0;
  const net = status === "cancelled" ? 0 : gross - costs;
  const pct = isOwner ? parse(share) : initialShare;
  const toBroker = Math.round((net * pct) / 100);

  return (
    <form action={action} className="adm-card form">
      {d.id ? <input type="hidden" name="id" value={d.id} /> : null}
      <h2>{d.id ? "Obchod" : "Nový obchod"}</h2>
      {locked ? <p className="adm-hint">Obchod je vyplacený. Upravit ho může jen majitel kanceláře.</p> : null}
      <fieldset disabled={locked} className="adm-fs">
        <label className="field-l">
          <span>Zakázka z nabídky</span>
          <select
            name="listing_id"
            value={listing}
            onChange={(e) => {
              setListing(e.target.value);
              const l = listings.find((x) => String(x.id) === e.target.value);
              if (l && !price && l.price) {
                setPrice(String(l.price));
                setPriceCur(l.currency === "EUR" ? "EUR" : "CZK");
              }
            }}
          >
            <option value="">Bez inzerátu (např. zastoupení kupujícího)</option>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field-l">
          <span>Název obchodu {listing ? "(nepovinné, jinak název inzerátu)" : "*"}</span>
          <input name="title" defaultValue={d.title} required={!listing} autoComplete="off" />
        </label>
        <div className="adm-grid2">
          <label className="field-l">
            <span>Typ</span>
            <select name="kind" defaultValue={d.kind ?? "sale"}>
              <option value="sale">Prodej</option>
              <option value="rent">Pronájem</option>
            </select>
          </label>
          <label className="field-l">
            <span>Stav</span>
            <select name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(DEAL_STATUS)
                .filter(([k]) => isOwner || k !== "payout" || d.status === "payout")
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
          <label className="field-l">
            <span>Klient (kupující / nájemce)</span>
            <input name="client" defaultValue={d.client ?? ""} autoComplete="off" />
          </label>
          <label className="field-l">
            <span>Sjednaná cena</span>
            <span className="adm-money">
              <input name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="tnum" />
              <select name="price_currency" value={priceCur} onChange={(e) => setPriceCur(e.target.value as PriceCurrency)} aria-label="Měna ceny">
                <option value="CZK">Kč</option>
                <option value="EUR">€</option>
              </select>
            </span>
          </label>
        </div>
        <CommissionField
          side="seller"
          label="Provize od prodávajícího / pronajímatele"
          mode={sellerMode}
          setMode={setSellerMode}
          value={sellerVal}
          setValue={setSellerVal}
          czk={sellerCzk}
          priceMissing={!priceN}
        />
        <CommissionField
          side="buyer"
          label="Provize od kupujícího / nájemce"
          mode={buyerMode}
          setMode={setBuyerMode}
          value={buyerVal}
          setValue={setBuyerVal}
          czk={buyerCzk}
          priceMissing={!priceN}
        />
        {showRate ? (
          <label className="field-l adm-rate">
            <span>Kurz eura (Kč za 1 €)</span>
            <input name="eur_rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className="tnum" required />
            <small className="adm-hint">
              {todayRate ? `Předvyplněno dnešním kurzem ČNB. Pokud klient platil jindy, zadejte kurz ze dne platby.` : "Kurz ČNB se teď nepodařilo načíst, zadejte ho ručně."}
            </small>
          </label>
        ) : null}
        <div className="adm-grid2">
          <label className="field-l">
            <span>Datum rezervace / smlouvy *</span>
            <input name="signed_at" type="date" defaultValue={d.signed_at ?? todayIso()} required />
          </label>
          <label className="field-l">
            <span>Provize uhrazena dne</span>
            <input name="paid_at" type="date" defaultValue={d.paid_at ?? ""} />
          </label>
          {isOwner ? (
            <>
              <label className="field-l">
                <span>Makléř</span>
                <select
                  name="broker_id"
                  value={broker}
                  onChange={(e) => {
                    setBroker(e.target.value);
                    if (!d.id) setShare(String(brokers.find((b) => String(b.id) === e.target.value)?.share ?? 50));
                  }}
                >
                  {brokers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-l">
                <span>Podíl makléře (%)</span>
                <input name="share_pct" type="number" min={0} max={100} step={0.5} value={share} onChange={(e) => setShare(e.target.value)} className="tnum" />
              </label>
            </>
          ) : null}
        </div>
        <label className="field-l">
          <span>Poznámka</span>
          <textarea name="note" rows={3} defaultValue={d.note ?? ""} />
        </label>
        {listing && status === "reserved" ? (
          <p className="adm-hint">Při uložení rezervace se inzerát na webu označí jako Rezervováno. Když obchod později zrušíte, vrátí se mezi volné.</p>
        ) : null}
        {listing && status !== "reserved" && status !== "cancelled" ? (
          <label className="adm-check">
            <input type="checkbox" name="close_listing" defaultChecked={!d.id && status !== "reserved"} key={status === "reserved" ? "r" : "o"} /> Inzerát přesunout do Realizováno a stáhnout z portálů
          </label>
        ) : null}
      </fieldset>

      <dl className="adm-split tnum" aria-live="polite">
        <div>
          <dt>Provize celkem</dt>
          <dd>{kc(status === "cancelled" ? 0 : gross)}</dd>
        </div>
        <div>
          <dt>Náklady zakázky</dt>
          <dd>− {kc(status === "cancelled" ? 0 : costs)}</dd>
        </div>
        <div>
          <dt>Čistá provize</dt>
          <dd>{kc(net)}</dd>
        </div>
        <div data-key="broker">
          <dt>Makléř ({nf.format(pct)} %)</dt>
          <dd>{kc(toBroker)}</dd>
        </div>
        <div>
          <dt>Kancelář</dt>
          <dd>{kc(net - toBroker)}</dd>
        </div>
      </dl>
      <p className="adm-hint">Částky bez DPH. Náklady se odečtou jen ty, které jsou u zakázky zapsané jako „odečíst z provize“.</p>
      <Msg s={state} />
      {!locked ? (
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ukládám…" : d.id ? "Uložit obchod" : "Zapsat obchod"}
        </button>
      ) : null}
    </form>
  );
}
