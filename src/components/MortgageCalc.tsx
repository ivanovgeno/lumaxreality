"use client";

import { useState } from "react";
import { IconPhone } from "./icons";

type Props = { price: number; rate: number; ltv: number; years: number; advisor: string; phone: string; url: string };

const czk = (n: number) => `${Math.round(n).toLocaleString("cs-CZ")} Kč`;

export function payment(loan: number, ratePct: number, years: number) {
  const n = years * 12;
  const r = ratePct / 100 / 12;
  return r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
}

/** Orientační splátka hypotéky u české nabídky. Sazbu nastavuje kancelář v administraci, kupující si ji může upravit. */
export function MortgageCalc({ price, rate: rate0, ltv: ltv0, years: years0, advisor, phone, url }: Props) {
  const [ltv, setLtv] = useState(ltv0);
  const [years, setYears] = useState(years0);
  const [rate, setRate] = useState(String(rate0).replace(".", ","));
  const r = Number(rate.replace(",", "."));
  const loan = (price * ltv) / 100;
  const monthly = Number.isFinite(r) && r >= 0 && r < 30 ? payment(loan, r, years) : null;
  return (
    <section id="hypoteka" className="media-sec mortgage" aria-labelledby="hyp-h">
      <h2 id="hyp-h">Kolik by stála hypotéka</h2>
      <div className="mortgage-grid">
        <div className="mortgage-inputs">
          <label className="field-l">
            <span>
              Výše úvěru <output className="tnum">{ltv} % · {czk(loan)}</output>
            </span>
            <input type="range" min={50} max={90} step={5} value={ltv} onChange={(e) => setLtv(Number(e.target.value))} />
          </label>
          <div className="row2">
            <label className="field-l">
              <span>Doba splácení</span>
              <select value={years} onChange={(e) => setYears(Number(e.target.value))}>
                {[15, 20, 25, 30].map((y) => (
                  <option key={y} value={y}>
                    {y} let
                  </option>
                ))}
              </select>
            </label>
            <label className="field-l">
              <span>Úroková sazba %</span>
              <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
            </label>
          </div>
        </div>
        <div className="mortgage-out">
          <span>Měsíční splátka</span>
          <strong className="tnum">{monthly !== null ? czk(monthly) : "–"}</strong>
          <small>Vlastní zdroje {czk(price - loan)}. Výpočet je orientační, nejde o nabídku úvěru.</small>
          {phone || url ? (
            <a className="btn btn-line" href={url || `tel:${phone.replace(/\s/g, "")}`} target={url ? "_blank" : undefined} rel={url ? "noopener" : undefined}>
              {url ? null : <IconPhone />} Probrat s hypotečním poradcem{advisor ? `: ${advisor}` : ""}
            </a>
          ) : (
            <a className="btn btn-line" href="#poptavka">
              Chci pomoct s financováním
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
