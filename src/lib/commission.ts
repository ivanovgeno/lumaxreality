/** How one side's commission was agreed. Shared by the deal form (live preview) and the server (the stored result). */
export type CommissionMode = "czk" | "eur" | "pct";
export type PriceCurrency = "CZK" | "EUR";

export const MODES: Record<CommissionMode, string> = { czk: "Kč", eur: "€", pct: "% z ceny" };

export const isMode = (v: unknown): v is CommissionMode => v === "czk" || v === "eur" || v === "pct";

/** True when the result needs a CZK/EUR rate. */
export const needsRate = (mode: CommissionMode, priceCurrency: PriceCurrency) => mode === "eur" || (mode === "pct" && priceCurrency === "EUR");

/**
 * The commission in CZK (whole crowns). Returns null when it cannot be worked out yet:
 * a percentage without a price, or euros without a rate.
 */
export function commissionCzk(
  mode: CommissionMode,
  value: number,
  price: number | null,
  priceCurrency: PriceCurrency,
  eurRate: number | null,
): number | null {
  if (!value) return 0;
  if (mode === "czk") return Math.round(value);
  if (mode === "eur") return eurRate ? Math.round(value * eurRate) : null;
  if (!price) return null;
  const inPriceCurrency = (price * value) / 100;
  if (priceCurrency === "CZK") return Math.round(inPriceCurrency);
  return eurRate ? Math.round(inPriceCurrency * eurRate) : null;
}

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });

/** "3 % z ceny", "5 000 €", "120 000 Kč" */
export function describeCommission(mode: CommissionMode, value: number | null): string {
  if (!value) return "–";
  if (mode === "pct") return `${nf.format(value)} % z ceny`;
  return `${nf.format(value)} ${mode === "eur" ? "€" : "Kč"}`;
}
