import "server-only";
import { conf } from "./settings";
import { getContent } from "./content";
import { sendMail } from "./mail";
import { RpcError, Session } from "./portals/sreality";
import type { PlatformKey } from "./platforms";
import type { User } from "./users";

/* "Vyzkoušet": signs in with the saved access and says in plain words what came back. Changes nothing on the other side. */

const plain = (e: unknown, who: string) =>
  e instanceof Error && e.name === "TimeoutError" ? `${who} neodpovídá.` : e instanceof TypeError ? `K ${who} se nepodařilo připojit.` : e instanceof Error ? e.message : String(e);

export async function tryPlatform(p: Exclude<PlatformKey, "poski">, me: User): Promise<{ ok: boolean; message: string }> {
  try {
    if (p === "sreality") {
      const s = new Session(Number(conf("SREALITY_CLIENT_ID")), conf("SREALITY_PASSWORD") ?? "", conf("SREALITY_SOFTWARE_KEY") ?? "");
      try {
        await s.open();
      } finally {
        await s.close();
      }
      return { ok: true, message: "Přihlášení k importu Sreality funguje." };
    }
    if (p === "mail") {
      await sendMail(me.email, "Zkouška odesílání z webu LUMAX Reality", "Tento e-mail přišel z administrace webu. Odesílání funguje, poptávky už budou chodit e-mailem.");
      return { ok: true, message: `Zkušební e-mail odešel na ${me.email}.` };
    }
    if (p === "meta") {
      const pixel = getContent("tracking").meta;
      if (!pixel) return { ok: false, message: "Nejdřív vyplňte ID Meta Pixelu v části Měření a reklama." };
      const res = await fetch(`https://graph.facebook.com/v26.0/${pixel}?fields=id`, { headers: { Authorization: `Bearer ${conf("META_CAPI_TOKEN")}` }, signal: AbortSignal.timeout(10000) });
      if (res.ok) return { ok: true, message: "Meta token přijala a pixel zná." };
      const err = ((await res.json().catch(() => null)) as { error?: { code?: number; message?: string } } | null)?.error;
      return { ok: false, message: err?.code === 190 ? "Meta token neplatí nebo vypršel. Vytvořte nový." : `Meta odpověděla: ${err?.message ?? `HTTP ${res.status}`}` };
    }
    return { ok: false, message: "Tohle propojení se zkouší až odesláním inzerátu." };
  } catch (e) {
    if (e instanceof RpcError) return { ok: false, message: `Sreality přihlášení odmítla (${e.status} ${e.detail}). Zkontrolujte ID klienta, heslo a softwarový klíč.` };
    return { ok: false, message: plain(e, p === "mail" ? "Resend" : p === "meta" ? "Metě" : "Sreality") };
  }
}
