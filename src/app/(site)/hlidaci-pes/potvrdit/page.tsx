import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmWatchdog, watchdogByToken } from "@/lib/watchdogs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Potvrzení e-mailu", robots: { index: false } };

/* The button confirms, not the visit: link scanners in mail clients open the page too. */
async function confirm(fd: FormData) {
  "use server";
  const t = String(fd.get("t") ?? "").slice(0, 64);
  confirmWatchdog(t);
  redirect(`/hlidaci-pes/potvrdit?t=${encodeURIComponent(t)}`);
}

export default async function Potvrdit({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const found = t ? watchdogByToken(String(t).slice(0, 64)) : null;
  const w = found?.active ? found : null;
  const done = !!w?.confirmed_at;
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>{!w ? "Odkaz už neplatí" : done ? "E-mail je potvrzený" : "Potvrďte svůj e-mail"}</h1>
        <p className="lede">
          {!w
            ? "Zasílání nabídek je zrušené nebo odkaz není celý. Vyplňte prosím formulář Buďte první znovu."
            : done
              ? `Nové nabídky podle hledání „${w.label}“ vám budeme posílat na ${w.email}.`
              : `Chcete na ${w.email} dostávat nové nabídky podle hledání „${w.label}“?`}
        </p>
      </header>
      <div className="cta-row section" style={{ paddingTop: 0 }}>
        {w && !done ? (
          <form action={confirm}>
            <input type="hidden" name="t" value={w.token} />
            <button className="btn btn-gold" type="submit">
              Ano, posílejte mi nabídky
            </button>
          </form>
        ) : null}
        <Link href="/nabidka" className="btn btn-line">
          Prohlédnout nabídku
        </Link>
      </div>
    </div>
  );
}
