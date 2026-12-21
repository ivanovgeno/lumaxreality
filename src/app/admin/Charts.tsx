"use client";

import { useState, type CSSProperties } from "react";

/* Earnings & costs charts for the Výkon page. Palette validated for the dark admin surface
   (broker blue / office gold / costs magenta: all-pairs CVD ΔE ≥ 10.6, contrast ≥ 3:1). */

export type MonthPoint = { month: string; label: string; broker: number; office: number; costs: number; deals: number };

const czk = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
export const kc = (n: number) => `${czk.format(Math.round(n))} Kč`;
function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} mil.`;
  if (n >= 1_000) return `${Math.round(n / 1_000).toLocaleString("cs-CZ")} tis.`;
  return czk.format(n);
}
/** Axis top as 4 round steps (100 / 200 / 250 / 500 × 10^k), so ticks read 100 tis., 200 tis. … */
function niceMax(v: number) {
  if (v <= 0) return 4;
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p * 4;
}
/** Bar with rounded data-end only; the baseline end stays square. */
function topRounded(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function Legend({ items }: { items: { key: string; label: string }[] }) {
  return (
    <ul className="viz-legend">
      {items.map((i) => (
        <li key={i.key}>
          <i data-s={i.key} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function MonthlyChart({ points, brokerLabel }: { points: MonthPoint[]; brokerLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 250;
  const m = { l: 58, r: 8, t: 12, b: 28 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const max = niceMax(Math.max(...points.map((p) => Math.max(p.broker + p.office, p.costs))));
  const y = (v: number) => m.t + ih - (v / max) * ih;
  const slot = iw / points.length;
  const bw = Math.min(18, slot / 3);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const empty = points.every((p) => !p.broker && !p.office && !p.costs);
  const hp = hover != null ? points[hover] : null;

  return (
    <figure className="viz">
      <Legend
        items={[
          { key: "broker", label: brokerLabel },
          { key: "office", label: "Kanceláři" },
          { key: "costs", label: "Náklady" },
        ]}
      />
      {empty ? (
        <p className="viz-empty">Za posledních 12 měsíců zatím nejsou zapsané obchody ani náklady.</p>
      ) : (
        <div className="viz-plot" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Výdělek a náklady po měsících za posledních 12 měsíců">
            {ticks.map((t) => (
              <g key={t}>
                <line className="viz-grid" x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} />
                <text className="viz-tick" x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end">
                  {t === 0 ? "0" : compact(t)}
                </text>
              </g>
            ))}
            {points.map((p, i) => {
              const cx = m.l + slot * i + slot / 2;
              const x1 = cx - bw - 2;
              const x2 = cx + 2;
              const yb = y(p.broker);
              const yo = y(p.broker + p.office);
              return (
                <g key={p.month}>
                  {hover === i ? <rect className="viz-hl" x={m.l + slot * i + 2} y={m.t} width={slot - 4} height={ih} rx={4} /> : null}
                  {/* stacked: broker share at the base, office on top, 2px surface gap between */}
                  <path className="viz-s-broker" d={p.office ? (p.broker ? `M${x1},${y(0)}V${yb}H${x1 + bw}V${y(0)}Z` : "") : topRounded(x1, yb, bw, y(0) - yb)} />
                  {p.office ? <path className="viz-s-office" d={topRounded(x1, yo, bw, Math.max(0, yb - yo - (p.broker ? 2 : 0)))} /> : null}
                  <path className="viz-s-costs" d={topRounded(x2, y(p.costs), bw, y(0) - y(p.costs))} />
                  <text className="viz-tick" x={cx} y={H - 8} textAnchor="middle">
                    {p.label}
                  </text>
                  <rect
                    className="viz-hit"
                    x={m.l + slot * i}
                    y={m.t}
                    width={slot}
                    height={ih + m.b}
                    tabIndex={0}
                    aria-label={`${p.label}: ${brokerLabel} ${kc(p.broker)}, kanceláři ${kc(p.office)}, náklady ${kc(p.costs)}`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  />
                </g>
              );
            })}
            <line className="viz-base" x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} />
          </svg>
          {hp ? (
            <div
              className="viz-tip"
              style={{ left: `${((m.l + slot * hover! + slot / 2) / W) * 100}%` }}
              data-flip={hover! > points.length / 2 ? "true" : undefined}
            >
              <b>{monthName(hp.month)}</b>
              <dl className="tnum">
                <dt>
                  <i data-s="broker" />
                  {brokerLabel}
                </dt>
                <dd>{kc(hp.broker)}</dd>
                <dt>
                  <i data-s="office" />
                  Kanceláři
                </dt>
                <dd>{kc(hp.office)}</dd>
                <dt>
                  <i data-s="costs" />
                  Náklady
                </dt>
                <dd>{kc(hp.costs)}</dd>
                <dt>Obchody</dt>
                <dd>{hp.deals}</dd>
              </dl>
            </div>
          ) : null}
        </div>
      )}
      <details className="viz-table">
        <summary>Zobrazit jako tabulku</summary>
        <table className="adm-table adm-num tnum">
          <thead>
            <tr>
              <th scope="col">Měsíc</th>
              <th scope="col" className="r">
                {brokerLabel}
              </th>
              <th scope="col" className="r">
                Kanceláři
              </th>
              <th scope="col" className="r">
                Náklady
              </th>
              <th scope="col" className="r">
                Obchody
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.month}>
                <td>{monthName(p.month)}</td>
                <td className="r">{kc(p.broker)}</td>
                <td className="r">{kc(p.office)}</td>
                <td className="r">{kc(p.costs)}</td>
                <td className="r">{p.deals}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** Horizontal magnitude bars, one hue, value at the bar end. */
export function CostBars({ rows }: { rows: { key: string; label: string; amount: number; count: number }[] }) {
  if (!rows.length) return <p className="viz-empty">V tomto období nejsou zapsané žádné náklady.</p>;
  const max = Math.max(...rows.map((r) => r.amount));
  return (
    <ul className="viz-hbars tnum" aria-label="Náklady podle druhu">
      {rows.map((r) => (
        <li key={r.key} title={`${r.label}: ${kc(r.amount)} (${r.count}×)`}>
          <span className="viz-hlabel">
            {r.label.split(" (")[0]} <small>{r.count}×</small>
          </span>
          <span className="viz-htrack">
            <span className="viz-hbar" data-s="costs" style={{ "--w": Math.max(0.015, r.amount / max) } as CSSProperties} />
            <span className="viz-hval">{kc(r.amount)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Per broker: share + office part of the same net commission, stacked. */
export function BrokerBars({ rows }: { rows: { id: number; name: string; broker: number; office: number; costs: number; deals: number }[] }) {
  const live = rows.filter((r) => r.broker || r.office || r.costs);
  if (!live.length) return <p className="viz-empty">V tomto období zatím žádný makléř nemá obchod ani náklad.</p>;
  const max = Math.max(...live.map((r) => Math.max(r.broker + r.office, r.costs)));
  const w = (v: number) => ({ "--w": v / max }) as CSSProperties;
  return (
    <>
      <Legend
        items={[
          { key: "broker", label: "Podíl makléře" },
          { key: "office", label: "Kanceláři" },
          { key: "costs", label: "Náklady" },
        ]}
      />
      <ul className="viz-hbars viz-brokers tnum" aria-label="Výdělek a náklady podle makléřů">
        {live
          .sort((a, b) => b.broker + b.office - (a.broker + a.office))
          .map((r) => (
            <li key={r.id}>
              <span className="viz-hlabel">
                {r.name} <small>{r.deals} {r.deals === 1 ? "obchod" : r.deals >= 2 && r.deals <= 4 ? "obchody" : "obchodů"}</small>
              </span>
              <span className="viz-htrack" title={`Makléři ${kc(r.broker)} · kanceláři ${kc(r.office)}`}>
                {r.broker ? <span className="viz-hbar" data-s="broker" data-flat={r.office ? "true" : undefined} style={w(r.broker)} /> : null}
                {r.office ? <span className="viz-hbar" data-s="office" style={w(r.office)} /> : null}
                <span className="viz-hval">{kc(r.broker + r.office)}</span>
              </span>
              <span className="viz-htrack viz-thin" title={`Náklady ${kc(r.costs)}`}>
                {r.costs ? <span className="viz-hbar" data-s="costs" style={w(r.costs)} /> : null}
                <span className="viz-hval">{r.costs ? `náklady ${kc(r.costs)}` : "bez nákladů"}</span>
              </span>
            </li>
          ))}
      </ul>
    </>
  );
}
