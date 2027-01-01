"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireOwner } from "@/lib/auth";
import { take } from "@/lib/limits";
import { deletePartnerFeed, FEED_FORMATS, getPartnerFeed, savePartnerFeed, setPartnerFeedActive, type FeedFormat } from "@/lib/partner-feeds";
import { PLATFORMS, type Field, type PlatformKey } from "@/lib/platforms";
import { tryPlatform } from "@/lib/platform-test";
import { confSource, forgetTest, paused, platformReady, rawConf, saveTest, setConf, setPaused } from "@/lib/settings";

/* Administrace → Propojení. Owner and admin only. The record of changes says which field changed, never its value. */

export type PlatState = { error?: string; ok?: string; n?: number } | null;

const PAGE = "/admin/propojeni";
const platform = (fd: FormData) => {
  const k = String(fd.get("platform"));
  return Object.hasOwn(PLATFORMS, k) ? PLATFORMS[k as PlatformKey] : null;
};

/** The server sends the access to this address, so it has to be a public one. */
function publicUrl(v: string): URL | null {
  try {
    const u = new URL(v);
    const host = u.hostname;
    if (u.protocol !== "https:" || u.username || u.password) return null;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(host) || /\.(local|localhost|internal|lan|home|test|invalid)$/i.test(host)) return null;
    return u;
  } catch {
    return null;
  }
}

function problem(f: Field, v: string): string | null {
  if (/[\r\n]/.test(v)) return `${f.label}: hodnota má být na jednom řádku.`;
  if (f.kind === "number" && !/^\d{1,12}$/.test(v)) return `${f.label}: zadejte jen číslice.`;
  if (f.kind === "url" && !publicUrl(v)) return `${f.label}: vložte celou adresu, začíná https://.`;
  if (f.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return `${f.label}: e-mail nemá správný tvar.`;
  if (f.name === "MAIL_FROM" && !/^(?:[^<>@]{1,80} <[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,})$/.test(v)) return `${f.label}: vzor je LUMAX Reality <web@lumaxreality.cz>.`;
  return null;
}

export async function savePlatformAction(_p: PlatState, fd: FormData): Promise<PlatState> {
  const me = await requireOwner();
  const p = platform(fd);
  if (!p) return { error: "Tohle propojení neznáme." };
  if (!process.env.ADMIN_SECRET) return { error: "Přístupy nejde bezpečně uložit: na serveru chybí ADMIN_SECRET." };
  const next: { f: Field; value: string | null }[] = [];
  for (const f of p.fields) {
    const v = String(fd.get(f.name) ?? "").trim().slice(0, 1000);
    if (f.secret && !v) {
      if (fd.get(`clear:${f.name}`) === "on" && confSource(f.name) !== "server") next.push({ f, value: null });
      continue; // an empty secret field means "leave it as it is"
    }
    if (v) {
      const bad = problem(f, v);
      if (bad) return { error: bad };
    }
    if (v !== (rawConf(f.name) ?? "")) next.push({ f, value: v || null });
  }
  if (!next.length) return { ok: "Nic se nezměnilo.", n: Date.now() };
  // a saved password must not follow the address to another server
  for (const { f, value } of next) {
    if (f.kind !== "url" || f.secret || !value) continue;
    const old = rawConf(f.name);
    const moved = !old || publicUrl(old)?.host !== publicUrl(value)?.host;
    const kept = p.fields.filter((x) => x.secret && x.name !== "POSKI_FEED_URL" && rawConf(x.name) && !next.some((n) => n.f === x && n.value));
    if (moved && kept.length) return { error: `Změnila se adresa. Zadejte prosím znovu i: ${kept.map((x) => x.label).join(", ")}.` };
  }
  for (const { f, value } of next) setConf(f.name, value, me.name);
  forgetTest(p.key);
  audit(me, "Propojení uloženo", p.name, next.map(({ f, value }) => `${f.label}: ${value ? "změněno" : "smazáno"}`).join(", "));
  revalidatePath("/admin", "layout");
  if (!platformReady(p.key)) return { ok: "Uloženo. Ještě chybí některé povinné údaje.", n: Date.now() };
  return { ok: p.test ? "Uloženo. Teď propojení vyzkoušejte." : "Uloženo. Další uložený inzerát se už odešle.", n: Date.now() };
}

export async function testPlatformAction(_p: PlatState, fd: FormData): Promise<PlatState> {
  const me = await requireOwner();
  const p = platform(fd);
  if (!p?.test) return { error: "Tohle propojení vyzkoušet nejde." };
  if (!platformReady(p.key)) return { error: "Nejdřív vyplňte a uložte přístup." };
  if (paused(p.key)) return { error: "Propojení je pozastavené. Nejdřív ho zapněte." };
  if (!take("platform-test", p.key, 10, 600)) return { error: "Příliš mnoho pokusů. Zkuste to znovu za deset minut." };
  let r: { ok: boolean; message: string };
  if (p.key === "poski") {
    const { runningJob, startPoski } = await import("@/lib/poski/jobs");
    const { lastPoskiRuns } = await import("@/lib/poski/import");
    if (runningJob()) return { error: "Poski právě pracuje na jiném úkolu. Zkuste to za chvíli." };
    const before = lastPoskiRuns(1, "check")[0]?.id ?? 0;
    const done = await Promise.race([startPoski("check").then(() => true), new Promise<false>((res) => setTimeout(() => res(false), 25_000))]);
    if (!done) return { ok: "Kontrola ještě běží. Výsledek najdete na stránce Poski REAL.", n: Date.now() };
    const runs = lastPoskiRuns(4, "check").filter((x) => x.id > before);
    r = { ok: runs.length > 0 && runs.every((x) => x.ok), message: runs.map((x) => x.message).filter(Boolean).reverse().join(" ") || "Poski neodpověděla." };
  } else r = await tryPlatform(p.key, me);
  saveTest(p.key, r.ok, r.message, me.name);
  audit(me, "Propojení vyzkoušeno", p.name, r.ok ? "V pořádku" : "Nepovedlo se");
  revalidatePath(PAGE);
  return r.ok ? { ok: r.message, n: Date.now() } : { error: r.message, n: Date.now() };
}

export async function pausePlatformAction(fd: FormData) {
  const me = await requireOwner();
  const p = platform(fd);
  if (!p) return;
  const off = fd.get("off") === "1";
  setPaused(p.key, off, me.name);
  audit(me, off ? "Propojení pozastaveno" : "Propojení zapnuto", p.name);
  revalidatePath("/admin", "layout");
}

export async function forgetPlatformAction(fd: FormData) {
  const me = await requireOwner();
  const p = platform(fd);
  if (!p) return;
  for (const f of p.fields) setConf(f.name, null, me.name);
  forgetTest(p.key);
  setPaused(p.key, false, me.name);
  audit(me, "Přístup smazán", p.name);
  revalidatePath("/admin", "layout");
}

/* ---------- XML feeds for further portals ---------- */

export async function savePartnerFeedAction(_p: PlatState, fd: FormData): Promise<PlatState> {
  const me = await requireOwner();
  const id = Number(fd.get("id")) || undefined;
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const format = String(fd.get("format"));
  const country = String(fd.get("country") ?? "");
  if (!name) return { error: "Napište, pro koho feed je." };
  if (!Object.hasOwn(FEED_FORMATS, format)) return { error: "Vyberte formát." };
  if (country !== "" && country !== "CZ" && country !== "EG") return { error: "Vyberte zemi." };
  if (id && !getPartnerFeed(id)) return { error: "Feed už neexistuje." };
  savePartnerFeed({ id, name, format: format as FeedFormat, country });
  audit(me, id ? "Úprava feedu" : "Nový feed", name);
  revalidatePath(PAGE);
  return { ok: id ? "Uloženo." : "Feed je hotový. Adresu pošlete portálu.", n: Date.now() };
}

export async function togglePartnerFeedAction(fd: FormData) {
  const me = await requireOwner();
  const f = getPartnerFeed(Number(fd.get("id")));
  if (!f) return;
  setPartnerFeedActive(f.id, !f.active);
  audit(me, f.active ? "Feed vypnut" : "Feed zapnut", f.name);
  revalidatePath(PAGE);
}

export async function deletePartnerFeedAction(fd: FormData) {
  const me = await requireOwner();
  const f = getPartnerFeed(Number(fd.get("id")));
  if (!f) return;
  deletePartnerFeed(f.id);
  audit(me, "Smazán feed", f.name);
  revalidatePath(PAGE);
}
