import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { unsubscribe, watchdogByToken } from "@/lib/watchdogs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Odhlášení z upozornění", robots: { index: false } };

/* A click confirms the unsubscribe: link scanners in mail clients open the page but never press the button. */
async function confirm(fd: FormData) {
  "use server";
  const t = String(fd.get("t") ?? "").slice(0, 64);
  unsubscribe(t);
  redirect(`/hlidaci-pes/odhlasit?t=${encodeURIComponent(t)}`);
}

export default async function Odhlasit({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const w = t ? watchdogByToken(String(t).slice(0, 64)) : null;
  const done = w && !w.active;
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>{!w ? "Odkaz už neplatí" : done ? "Upozornění jsme zrušili" : "Zrušit upozornění na nabídky"}</h1>
        <p className="lede">
          {!w
            ? "Pokud vám přesto chodí e-maily, napište nám a zrušíme je ručně."
            : done
              ? `Na ${w.email} už nebudeme posílat nabídky podle hledání „${w.label}“.`
              : `Na ${w.email} posíláme nové nabídky podle hledání „${w.label}“.`}
        </p>
      </header>
      <div className="cta-row section" style={{ paddingTop: 0 }}>
        {w && !done ? (
          <form action={confirm}>
            <input type="hidden" name="t" value={w.token} />
            <button className="btn btn-gold" type="submit">
              Zrušit upozornění
            </button>
          </form>
        ) : null}
        <Link href="/nabidka" className="btn btn-line">
          Zpět na nabídku
        </Link>
      </div>
    </div>
  );
}
