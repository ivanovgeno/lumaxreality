import "server-only";
import { RpcError, Session } from "../portals/sreality";

/* Access to the Poski REAL import interface v1 (https://export-test.poskireal.cz/import/v1/).
   Poski allows one login per client at a time (status 486), so every use waits for the one before it. */

export const poskiImportConfigured = () =>
  Boolean(process.env.POSKI_IMPORT_URL && process.env.POSKI_CLIENT_ID && process.env.POSKI_PASSWORD && process.env.POSKI_SOFTWARE_KEY);

export type PoskiSeller = { seller_id: number; seller_rkid?: string; client_name?: string; client_login?: string };
export type PoskiAdvertRow = { advert_id: number; advert_rkid?: string };

/** What the office can do about the return codes of the interface. */
const HELP: Record<number, string> = {
  402: "Poski nezná ID klienta (POSKI_CLIENT_ID).",
  404: "Nabídka v Poski není, nejspíš ji tam někdo smazal.",
  405: "Importní klíč není aktivní (POSKI_SOFTWARE_KEY), napište podpoře Poski.",
  407: "Přihlášení do Poski se nezdařilo, zkontrolujte heslo a importní klíč.",
  415: "Účet kanceláře v Poski není aktivní.",
  452: "Poski chybí povinný údaj nebo má špatný tvar.",
  453: "Poski nenašla adresu, zkontrolujte obec, část obce a ulici.",
  454: "Poski nenašla adresu, zkontrolujte obec, část obce a ulici.",
  455: "Poski odmítla text: je krátký, dlouhý, nebo obsahuje nevhodné slovo.",
  461: "Makléř v Poski neexistuje.",
  486: "V Poski ještě běží předchozí přihlášení, zkusí se to znovu při dalším běhu.",
  500: "Chyba na straně Poski, zkusí se to znovu při dalším běhu.",
};
export function explain(e: unknown): string {
  if (e instanceof RpcError) return `${HELP[e.status] ?? "Poski vrátila chybu."} (${e.status} ${e.detail})`;
  if (e instanceof Error && e.name === "TimeoutError") return "Poski neodpověděla včas.";
  if (e instanceof TypeError) return "K Poski se nepodařilo připojit.";
  return e instanceof Error ? e.message : String(e);
}

// on globalThis: pages and the scheduler are bundled separately, the queue has to be one
const g = globalThis as unknown as { __poskiQueue?: Promise<unknown> };

export function withPoski<T>(work: (s: Session) => Promise<T>): Promise<T> {
  const run = async () => {
    const s = new Session(Number(process.env.POSKI_CLIENT_ID), process.env.POSKI_PASSWORD!, process.env.POSKI_SOFTWARE_KEY!, process.env.POSKI_IMPORT_URL!, true);
    try {
      await s.open();
      return await work(s);
    } catch (e) {
      throw new Error(explain(e));
    } finally {
      await s.close();
    }
  };
  const mine = (g.__poskiQueue ?? Promise.resolve()).then(run, run);
  g.__poskiQueue = mine.catch(() => {});
  return mine;
}

/** The interface describes "output" once as a struct and once as a list; both are read. */
export const rows = <T>(output: unknown): T[] => (Array.isArray(output) ? output : output && typeof output === "object" && Object.keys(output).length ? [output] : []) as T[];

export const sameId = (a: unknown, b: unknown) => {
  const n = (x: unknown) => String(x ?? "").trim().replace(/^0+(?=.)/, "");
  return n(a) !== "" && n(a) === n(b);
};
