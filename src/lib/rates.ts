import "server-only";

/** Today's CZK per 1 EUR from the Czech National Bank's public daily fixing; null when it cannot be reached. */
let cache: { day: string; rate: number } | null = null;

const CNB = "https://www.cnb.cz/cs/financni-trhy/devizovy-trh/kurzy-devizoveho-trhu/kurzy-devizoveho-trhu/denni_kurz.txt";

export async function eurRate(): Promise<number | null> {
  const day = new Date().toISOString().slice(0, 10);
  if (cache?.day === day) return cache.rate;
  try {
    const res = await fetch(CNB, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!res.ok) return cache?.rate ?? null;
    const line = (await res.text()).split("\n").find((l) => l.includes("|EUR|"));
    const parts = line?.split("|");
    const amount = Number(parts?.[2]);
    const rate = Number(parts?.[4]?.replace(",", "."));
    if (!amount || !Number.isFinite(rate)) return cache?.rate ?? null;
    cache = { day, rate: rate / amount };
    return cache.rate;
  } catch {
    return cache?.rate ?? null;
  }
}
