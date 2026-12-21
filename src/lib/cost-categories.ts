/* Shared by the server and the admin forms (finance.ts itself is server-only). */
export const COST_CATEGORIES = {
  ads: "Reklama (sociální sítě, PPC, inzerce)",
  portals: "Portály (topování, kredity)",
  legal: "Advokát, úschova, notář",
  presentation: "Prezentace (brožura, web, vizualizace)",
  photo: "Foto, video, 3D prohlídka",
  staging: "Home staging, úklid",
  print: "Tisk, cedule, banner",
  energy: "Energetický štítek (PENB)",
  fees: "Poplatky (katastr, výpisy, ověření)",
  travel: "Doprava",
  other: "Ostatní",
} as const;
export type CostCategory = keyof typeof COST_CATEGORIES;

/* VAT on costs. `amount` on a cost is always the base without VAT (all reports and the commission split
   run without VAT); `vat` holds the tax, so base + vat = what the invoice says. */
export const VAT_RATES = [21, 12, 0] as const;
export type VatRate = (typeof VAT_RATES)[number];
export const VAT_LABEL: Record<VatRate, string> = { 21: "21 %", 12: "12 %", 0: "Bez DPH" };
export const isVatRate = (n: number): n is VatRate => (VAT_RATES as readonly number[]).includes(n);

/** Entered figure → base and VAT, rounded to whole crowns the way invoices are. */
export function splitVat(entered: number, rate: VatRate, withVat: boolean): { base: number; vat: number } {
  if (!rate) return { base: Math.round(entered), vat: 0 };
  if (withVat) {
    const base = Math.round(entered / (1 + rate / 100));
    return { base, vat: Math.round(entered) - base };
  }
  return { base: Math.round(entered), vat: Math.round((entered * rate) / 100) };
}
