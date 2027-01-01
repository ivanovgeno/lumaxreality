"use server";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, STEP_COOKIE, readStep, sessionMaxAge, signSession, signStep, stepMaxAge } from "@/lib/session";
import { beginTwoFactor, checkCode, finishTwoFactor, recoveryLeft, spendRecovery, stopTwoFactor, twoFactorOn } from "@/lib/totp";
import { forgive, take, visitorIp } from "@/lib/limits";
import { audit, changes } from "@/lib/audit";
import { qrPath } from "@/lib/qr";
import { canEdit, isOwner, requireOwner, requireUser } from "@/lib/auth";
import { canManageUser, ROLES } from "@/lib/roles";
import {
  authenticate,
  bumpEpoch,
  countOwners,
  createUser,
  getUser,
  userByEmail,
  type User,
  MIN_PASSWORD,
  reassignListings,
  saveLevel,
  deleteLevel,
  getLevel,
  setPassword,
  updateUser,
  type Role, OWNER_FIELDS, PUBLIC_FIELDS, RECORD_FIELDS, type ProfileField } from "@/lib/users";
import { dataDir } from "@/lib/db";
import { getForecast, saveForecast } from "@/lib/forecast";
import { followStatus } from "@/lib/realise";
import { eurRate } from "@/lib/rates";
import { isMode, type CommissionMode } from "@/lib/commission";
import { deleteListing, getListing, saveListing, setImages, setListingStatus, type ListingInput } from "@/lib/listings";
import { syncAll, syncListing } from "@/lib/portals";
import { assignLead, deleteLead, getLead, setLeadHandled, setLeadNote } from "@/lib/leads";
import { isRegion } from "@/lib/regions";
import { matterportId, matterportUrl } from "@/lib/media";
import { removeFilesOf } from "@/lib/documents";
import { CATEGORIES, FEATURES, PORTALS, STATUSES, type Feature, type PortalKey } from "@/lib/codebook";

/* ---------- login ---------- */

export type LoginState = { error?: string; code?: boolean } | null;

const cookieBase = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" } as const;
const signIn = async (id: number, epoch: number) => (await cookies()).set(SESSION_COOKIE, await signSession(id, epoch), { ...cookieBase, maxAge: sessionMaxAge });
const nextPage = (fd: FormData) => {
  const next = String(fd.get("next") ?? "");
  return /^\/admin(?:[/?]|$)/.test(next) ? next : "/admin";
};
const QUARTER = 15 * 60;
const TOO_MANY = "Příliš mnoho pokusů. Zkuste to znovu za čtvrt hodiny.";

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  if (!process.env.ADMIN_SECRET) return { error: "Administrace není nastavená: chybí ADMIN_SECRET." };
  const email = String(fd.get("email") ?? "").trim().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Vyplňte e-mail i heslo." };
  // counted before the password is checked, so parallel guesses do not slip through.
  // The cap per account is high on purpose: a stranger must not be able to lock the owner out easily.
  const ip = await visitorIp();
  if (!take("login-ip", ip, 20, QUARTER) || !take("login", `${ip} ${email}`, 6, QUARTER) || !take("login-mail", email, 100, 3600)) return { error: TOO_MANY };
  const user = await authenticate(email, password);
  if (!user) {
    const known = userByEmail(email);
    if (known) audit(known, "Neúspěšné přihlášení", null, "Špatné heslo nebo vypnutý účet");
    await new Promise((r) => setTimeout(r, 600));
    return { error: "E-mail nebo heslo nesedí, případně je účet vypnutý." };
  }
  forgive("login", `${ip} ${email}`);
  // a lost phone and lost codes: whoever runs the server can let this one account in with the password alone
  if (twoFactorOn(user.id) && process.env.ADMIN_2FA_SKIP?.trim().toLowerCase() !== user.email.toLowerCase()) {
    (await cookies()).set(STEP_COOKIE, await signStep(user.id, user.session_epoch), { ...cookieBase, maxAge: stepMaxAge });
    return { code: true };
  }
  await signIn(user.id, user.session_epoch);
  audit(user, "Přihlášení");
  redirect(nextPage(fd));
}

/** Second step: the code from the phone, or a recovery code. */
export async function loginCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const jar = await cookies();
  const claims = await readStep(jar.get(STEP_COOKIE)?.value);
  const user = claims ? getUser(claims.userId) : null;
  if (!claims || !user || !user.active || user.session_epoch !== claims.epoch) return { error: "Přihlášení trvalo moc dlouho. Začněte znovu heslem." };
  if (!take("code", String(user.id), 6, QUARTER)) return { error: TOO_MANY, code: true };
  const typed = String(fd.get("code") ?? "").trim().slice(0, 40);
  const digits = typed.replace(/\s/g, "");
  const app = checkCode(user.id, digits);
  if (!app && !spendRecovery(user.id, typed)) {
    audit(user, "Neúspěšné přihlášení", null, "Špatný ověřovací kód");
    return { error: "Kód nesedí. Zkuste ten, který aplikace ukazuje právě teď.", code: true };
  }
  forgive("code", String(user.id));
  jar.delete(STEP_COOKIE);
  await signIn(user.id, user.session_epoch);
  audit(user, "Přihlášení", null, app ? "S ověřovacím kódem" : `Záložním kódem, zbývá ${recoveryLeft(user.id)}`);
  redirect(nextPage(fd));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/prihlaseni");
}

/* ---------- two-step sign-in, each person for their own account ---------- */

export type TwoState = { error?: string; ok?: string; setup?: { secret: string; qr: { d: string; size: number } | null; uri: string }; codes?: string[] } | null;

const ownPassword = async (me: User, fd: FormData) => {
  if (!take("own-password", String(me.id), 10, QUARTER)) return TOO_MANY;
  return (await authenticate(me.email, String(fd.get("current") ?? "").slice(0, 200))) ? null : "Heslo nesedí.";
};

export async function beginTwoFactorAction(_p: TwoState, fd: FormData): Promise<TwoState> {
  const me = await requireUser();
  if (twoFactorOn(me.id)) return { error: "Dvoufázové ověření už máte zapnuté. Obnovte stránku." };
  const bad = await ownPassword(me, fd);
  if (bad) return { error: bad };
  const s = beginTwoFactor(me.id, me.email);
  return { setup: { ...s, qr: qrPath(s.uri) } };
}

export async function finishTwoFactorAction(_p: TwoState, fd: FormData): Promise<TwoState> {
  const me = await requireUser();
  if (twoFactorOn(me.id)) return { error: "Dvoufázové ověření už máte zapnuté. Obnovte stránku." };
  if (!take("code", String(me.id), 6, QUARTER)) return { error: TOO_MANY };
  if (!checkCode(me.id, String(fd.get("code") ?? "").replace(/\s/g, ""))) return { error: "Kód nesedí. Zkuste ten, který aplikace ukazuje právě teď." };
  const codes = finishTwoFactor(me.id);
  forgive("code", String(me.id));
  // devices signed in with the password alone have to pass the second step too
  bumpEpoch(me.id);
  await signIn(me.id, getUser(me.id)!.session_epoch);
  audit(me, "Zapnuto dvoufázové ověření", me.name);
  return { codes };
}

export async function stopTwoFactorAction(_p: TwoState, fd: FormData): Promise<TwoState> {
  const me = await requireUser();
  const bad = await ownPassword(me, fd);
  if (bad) return { error: bad };
  if (!take("code", String(me.id), 6, QUARTER)) return { error: TOO_MANY };
  const typed = String(fd.get("code") ?? "").trim().slice(0, 40);
  if (!checkCode(me.id, typed.replace(/\s/g, "")) && !spendRecovery(me.id, typed)) return { error: "Kód nesedí." };
  stopTwoFactor(me.id);
  forgive("code", String(me.id));
  audit(me, "Vypnuto dvoufázové ověření", me.name);
  revalidatePath("/admin/ucet");
  return { ok: "Dvoufázové ověření je vypnuté." };
}

/** The owner helps a broker who lost the phone and the recovery codes. */
export async function resetTwoFactorAction(fd: FormData) {
  const me = await requireOwner();
  const u = getUser(Number(fd.get("id")));
  if (!u || u.id === me.id || !canManageUser(me, u) || !twoFactorOn(u.id)) return;
  stopTwoFactor(u.id);
  audit(me, "Vypnuto dvoufázové ověření", u.name);
  revalidatePath(`/admin/makleri/${u.id}`);
}

/* ---------- listings ---------- */

export type SaveState = { error?: string } | null;

const listingName = (l: { number: string; title: string }) => `${l.number} ${l.title}`;
const LISTING_LABELS: Record<string, string> = {
  status: "stav", title: "název", price: "cena", currency: "měna", price_unit: "*cena za", price_hidden: "?skrytá cena", price_note: "poznámka k ceně",
  description: "popis", offer: "*nabídka", category: "typ", country: "*země", region: "kraj", city: "obec", district: "část obce", street: "ulice",
  hide_street: "?skrytá ulice", lat: "*poloha", lng: "*poloha", broker_id: "*makléř", disposition: "dispozice", area_usable: "užitná plocha",
  area_plot: "pozemek", area_built: "zastavěná plocha", floor: "patro", floors_total: "počet pater", condition: "*stav nemovitosti",
  construction: "*konstrukce", ownership: "*vlastnictví", energy_class: "energetická třída", furnished: "*vybavení", year_built: "rok výstavby",
  features: "vlastnosti", portals: "portály", video_url: "video", video_file: "soubor videa", tour_url: "3D prohlídka", video_orientation: "*orientace videa",
};

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/\s/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const str = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s || null;
};

async function storeUploads(files: File[], kind: "photo" | "plan" = "photo"): Promise<string[]> {
  const real = files.filter((f) => f && f.size > 0);
  if (!real.length) return [];
  // Loaded at runtime so the bundler does not try to link the native module (fails on some Windows drives).
  const moduleName = ["sh", "arp"].join("");
  const sharp = createRequire(path.join(process.cwd(), "package.json"))(moduleName) as typeof import("sharp").default;
  const month = new Date().toISOString().slice(0, 7);
  const dir = path.join(dataDir, "uploads", month);
  await fs.mkdir(dir, { recursive: true });
  const urls: string[] = [];
  for (const f of real) {
    const buf = Buffer.from(await f.arrayBuffer());
    if (kind === "plan" && (f.type === "application/pdf" || buf.subarray(0, 5).toString() === "%PDF-")) {
      // floor plans often come as PDF from the architect: keep the file as it is
      const name = `${crypto.randomUUID()}.pdf`;
      await fs.writeFile(path.join(dir, name), buf);
      urls.push(`/media/${month}/${name}`);
      continue;
    }
    if (!f.type.startsWith("image/")) continue;
    const name = `${crypto.randomUUID()}.jpg`;
    const img = sharp(buf).rotate();
    if (kind === "plan") {
      // line drawings: larger, sharper, transparent background turned white
      await img.flatten({ background: "#ffffff" }).resize({ width: 3200, height: 3200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92, mozjpeg: true }).toFile(path.join(dir, name));
    } else {
      await img.resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(dir, name));
    }
    urls.push(`/media/${month}/${name}`);
  }
  return urls;
}

export async function saveListingAction(_prev: SaveState, fd: FormData): Promise<SaveState> {
  const me = await requireUser();
  const id = Number(fd.get("id")) || undefined;
  const existing = id ? getListing(id) : null;
  if (id && !existing) return { error: "Inzerát už neexistuje." };
  if (existing && !canEdit(me, existing)) return { error: "Tento inzerát patří jinému makléři, upravit ho nemůžete." };
  // the owner assigns listings to any active broker; a broker always files under himself
  let broker = me;
  if (isOwner(me)) {
    const chosen = getUser(Number(fd.get("broker_id")) || me.id);
    if (!chosen || !chosen.active) return { error: "Vybraný makléř neexistuje nebo má vypnutý účet." };
    broker = chosen;
  } else if (existing?.broker_id && existing.broker_id !== me.id) {
    return { error: "Tento inzerát patří jinému makléři." };
  }
  const title = str(fd.get("title"));
  const city = str(fd.get("city"));
  const category = String(fd.get("category"));
  if (!title) return { error: "Chybí název inzerátu." };
  if (!city) return { error: "Chybí obec / město." };
  const region = str(fd.get("region"));
  if (region && !isRegion(region)) return { error: "Vyberte kraj ze seznamu." };
  if (!(category in CATEGORIES)) return { error: "Vyberte kategorii." };
  const status = String(fd.get("status"));
  const country = fd.get("country") === "EG" ? "EG" : "CZ";

  if (fd.get("video_uploading")) return { error: "Video se ještě nahrává. Počkejte, až se nahraje, a pak uložte." };
  const videoUrl = str(fd.get("video_url"));
  if (videoUrl && !/^https?:\/\//i.test(videoUrl)) return { error: "Odkaz na video musí začínat https://" };
  const videoFile = str(fd.get("video_file"));
  if (videoFile && !/^\/media\/\d{4}-\d{2}\/[\w-]+\.(mp4|webm|mov)$/i.test(videoFile)) return { error: "Nahrané video se nepodařilo přiřadit. Nahrajte ho znovu." };
  const tourRaw = str(fd.get("tour_url"));
  const mpId = matterportId(tourRaw);
  if (tourRaw && !mpId && !/^https:\/\//i.test(tourRaw))
    return { error: "Matterport: vložte odkaz na prohlídku (my.matterport.com/show/?m=…) nebo ID modelu." };
  const tourUrl = mpId ? matterportUrl(mpId) : tourRaw;

  const closedMonth = str(fd.get("closed_month"));
  if (closedMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(closedMonth)) return { error: "Datum realizace: vyberte měsíc a rok." };
  const input: ListingInput & { id?: number } = {
    ...(fd.has("closed_month") ? { closed_at: closedMonth ? `${closedMonth}-15T12:00:00.000Z` : null } : {}),
    id,
    status: (status in STATUSES ? status : "draft") as ListingInput["status"],
    offer: fd.get("offer") === "rent" ? "rent" : "sale",
    category: category as ListingInput["category"],
    country,
    ...(country === "EG" ? { region: null } : fd.has("region") ? { region } : {}),
    city,
    district: str(fd.get("district")),
    street: str(fd.get("street")),
    hide_street: fd.get("hide_street") === "on" ? 1 : 0,
    lat: num(fd.get("lat")),
    lng: num(fd.get("lng")),
    price: num(fd.get("price")),
    currency: fd.get("currency") === "EUR" ? "EUR" : "CZK",
    price_unit: fd.get("price_unit") === "month" ? "month" : "total",
    price_note: str(fd.get("price_note")),
    price_hidden: fd.get("price_hidden") === "on" ? 1 : 0,
    title,
    description: String(fd.get("description") ?? "").trim(),
    title_en: str(fd.get("title_en")),
    description_en: str(fd.get("description_en")),
    area_usable: num(fd.get("area_usable")),
    area_plot: num(fd.get("area_plot")),
    area_built: num(fd.get("area_built")),
    disposition: str(fd.get("disposition")),
    floor: num(fd.get("floor")),
    floors_total: num(fd.get("floors_total")),
    condition: str(fd.get("condition")),
    construction: str(fd.get("construction")),
    ownership: str(fd.get("ownership")),
    energy_class: str(fd.get("energy_class")),
    furnished: str(fd.get("furnished")),
    features: fd.getAll("features").map(String).filter((f) => f in FEATURES) as Feature[],
    year_built: num(fd.get("year_built")),
    video_url: videoUrl,
    video_file: videoFile,
    video_orientation: fd.get("video_orientation") === "portrait" ? "portrait" : "landscape",
    tour_url: tourUrl,
    // only the owner decides what is featured on the homepage
    featured: isOwner(me) ? (fd.get("featured") === "on" ? 1 : 0) : (existing?.featured ?? 0),
    cz_seller: country === "EG" && fd.get("cz_seller") === "on" ? 1 : 0,
    broker_id: broker.id,
    broker_name: broker.name,
    broker_phone: broker.phone,
    broker_email: broker.email,
    portals: fd.getAll("portals").map(String).filter((p) => p in PORTALS) as PortalKey[],
  };

  let kept: { url: string; alt?: string | null }[] = [];
  try {
    kept = JSON.parse(String(fd.get("images") ?? "[]"));
  } catch {
    return { error: "Seznam fotografií se nepodařilo načíst. Obnovte stránku a zkuste to znovu." };
  }
  let keptPlans: { url: string; alt?: string | null }[] = [];
  try {
    keptPlans = JSON.parse(String(fd.get("plans") ?? "[]"));
  } catch {
    return { error: "Seznam půdorysů se nepodařilo načíst. Obnovte stránku a zkuste to znovu." };
  }
  let uploaded: string[] = [];
  let uploadedPlans: string[] = [];
  try {
    uploaded = await storeUploads(fd.getAll("files") as File[]);
    uploadedPlans = await storeUploads(fd.getAll("plan_files") as File[], "plan");
  } catch (e) {
    return { error: `Soubory se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }

  // expected commission: internal, stored apart from the listing
  const fcNum = (k: string) => {
    const n = Number(String(fd.get(k) ?? "").replace(/[\s\u00a0]/g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const fcMode = (k: string, dflt: CommissionMode) => (isMode(fd.get(k)) ? (fd.get(k) as CommissionMode) : dflt);
  for (const k of ["exp_seller_value", "exp_buyer_value"]) {
    const raw = String(fd.get(k) ?? "").trim();
    if (raw && fcNum(k) === null) return { error: "Očekávaná provize: pište částku nebo procento jako číslo." };
  }
  const forecast = {
    seller_mode: fcMode("exp_seller_mode", "pct"),
    seller_value: fcNum("exp_seller_value"),
    buyer_mode: fcMode("exp_buyer_mode", "czk"),
    buyer_value: fcNum("exp_buyer_value"),
    note: str(fd.get("exp_note")),
  };
  if (forecast.seller_mode === "pct" && (forecast.seller_value ?? 0) > 100) return { error: "Očekávaná provize: procento musí být do 100." };
  if (forecast.buyer_mode === "pct" && (forecast.buyer_value ?? 0) > 100) return { error: "Očekávaná provize: procento musí být do 100." };

  const rate = await eurRate();
  const fcBefore = existing ? getForecast(existing.id) : null;
  const saved = saveListing(input);
  let commissionChanged = false;
  if (fd.has("exp_seller_value")) {
    saveForecast(saved.id, forecast);
    commissionChanged = (["seller_mode", "seller_value", "buyer_mode", "buyer_value"] as const).some((k) => (fcBefore?.[k] ?? null) !== (forecast[k] ?? null));
  }
  followStatus(saved.id, existing?.status, rate, me.id, commissionChanged);
  setImages(saved.id, [...kept, ...uploaded.map((url) => ({ url, alt: title }))]);
  setImages(saved.id, [...keptPlans, ...uploadedPlans.map((url) => ({ url, alt: `Půdorys – ${title}` }))], "plan");
  await syncListing(saved.id);
  revalidatePath("/", "layout");
  const diff = existing ? changes(existing, input, LISTING_LABELS, { status: STATUSES, category: CATEGORIES }) : "";
  const pics = [
    uploaded.length ? `přidáno fotek: ${uploaded.length}` : "",
    existing && kept.length < existing.images.length ? `odebráno fotek: ${existing.images.length - kept.length}` : "",
    commissionChanged ? "očekávaná provize" : "",
  ];
  audit(me, existing ? "Úprava inzerátu" : "Nový inzerát", listingName(saved), [diff, ...pics].filter(Boolean).join(", "));
  redirect(`/admin/inzeraty/${saved.id}?ulozeno=1`);
}

export async function syncListingAction(fd: FormData) {
  const me = await requireUser();
  const id = Number(fd.get("id"));
  const l = getListing(id);
  if (l && canEdit(me, l)) {
    await syncListing(id);
    audit(me, "Odesláno na portály", listingName(l));
  }
  revalidatePath(`/admin/inzeraty/${id}`);
}

export async function syncAllAction() {
  const me = await requireOwner();
  await syncAll();
  audit(me, "Odesláno na portály", "Všechny inzeráty");
  revalidatePath("/admin", "layout");
}

export async function deleteListingAction(fd: FormData) {
  const me = await requireUser();
  const id = Number(fd.get("id"));
  const l = getListing(id);
  if (l && canEdit(me, l)) {
    // take it down everywhere first
    saveListing({ ...l, id: l.id, status: "archived" });
    await syncListing(l.id);
    removeFilesOf({ listing_id: l.id });
    deleteListing(l.id);
    audit(me, "Smazán inzerát", listingName(l));
  }
  revalidatePath("/", "layout");
  redirect("/admin/inzeraty");
}

export async function leadHandledAction(fd: FormData) {
  const me = await requireUser();
  const lead = getLead(Number(fd.get("id")));
  if (!lead) return;
  const listing = lead.listing_id ? getListing(lead.listing_id) : null;
  if (!isOwner(me) && (lead.broker_id ?? listing?.broker_id) !== me.id) return;
  setLeadHandled(lead.id, fd.get("handled") === "1");
  audit(me, fd.get("handled") === "1" ? "Poptávka vyřízena" : "Poptávka vrácena mezi nevyřízené", `č. ${lead.id}`);
  revalidatePath("/admin", "layout");
}

/** The note, and for the owner and admin also who takes care of the enquiry. */
export async function saveLeadAction(fd: FormData) {
  const me = await requireUser();
  const lead = getLead(Number(fd.get("id")));
  if (!lead) return;
  const listing = lead.listing_id ? getListing(lead.listing_id) : null;
  if (!isOwner(me) && (lead.broker_id ?? listing?.broker_id) !== me.id) return;
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000) || null;
  if (note !== lead.note) {
    setLeadNote(lead.id, note);
    audit(me, "Poznámka k poptávce", `č. ${lead.id}`);
  }
  if (isOwner(me) && fd.has("broker_id")) {
    const to = Number(fd.get("broker_id")) || null;
    const who = to ? getUser(to) : null;
    if (to !== lead.broker_id && (!to || who?.active)) {
      assignLead(lead.id, to);
      audit(me, "Poptávka přidělena", `č. ${lead.id}`, who ? who.name : "podle inzerátu");
    }
  }
  revalidatePath("/admin", "layout");
}

export async function deleteLeadAction(fd: FormData) {
  const me = await requireOwner();
  const lead = getLead(Number(fd.get("id")));
  if (!lead) return;
  deleteLead(lead.id);
  audit(me, "Smazána poptávka", `č. ${lead.id}`);
  revalidatePath("/admin", "layout");
}

/* ---------- brokers (owner) and own account ---------- */

export type UserState = { error?: string; ok?: string; n?: number } | null;

// for the record of changes, see changes() in lib/audit.ts
const USER_LABELS: Record<string, string> = {
  name: "jméno", email: "e-mail", phone: "telefon", title: "pozice", role: "*role", active: "?aktivní", public: "?na webu", photo_url: "*fotka",
  commission_share: "podíl z provize", level_id: "*úroveň", bio: "medailonek", languages: "jazyky", region: "oblast", instagram: "Instagram",
  facebook: "Facebook", linkedin: "LinkedIn", whatsapp: "WhatsApp", ico: "IČO", dic: "DIČ", address: "*adresa", bank_account: "*číslo účtu",
  qualification_no: "osvědčení", qualification_until: "platnost osvědčení", insurance: "pojištění", insurance_until: "platnost pojištění",
  started_at: "nástup", internal_note: "*poznámka",
};

function readProfile(fd: FormData) {
  return {
    name: String(fd.get("name") ?? "").trim(),
    email: String(fd.get("email") ?? "").trim().toLowerCase(),
    phone: String(fd.get("phone") ?? "").trim(),
    title: String(fd.get("title") ?? "").trim() || "realitní makléř",
  };
}

/** Extended profile: web presentation, invoicing, qualification. Empty fields are stored as null. */
function readExtras(fd: FormData, fields: readonly ProfileField[]): { data: Partial<Record<ProfileField, string | null>>; error?: string } {
  const data: Partial<Record<ProfileField, string | null>> = {};
  for (const f of fields) {
    if (!fd.has(f)) continue; // a form that does not show the field leaves it untouched
    let v: string | null = String(fd.get(f) ?? "").trim() || null;
    if (v && (f === "qualification_until" || f === "insurance_until" || f === "started_at") && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { data, error: "Datum nesedí." };
    if (v && f === "ico") {
      v = v.replace(/\s/g, "");
      if (!/^\d{8}$/.test(v)) return { data, error: "IČO má 8 číslic." };
    }
    if (v && f === "dic") v = v.replace(/\s/g, "").toUpperCase();
    if (v && (f === "instagram" || f === "facebook" || f === "linkedin")) {
      // a handle or a full link; stored as a link
      if (!/^https?:\/\//i.test(v)) {
        const handle = v.replace(/^@/, "");
        v = f === "instagram" ? `https://www.instagram.com/${handle}` : f === "facebook" ? `https://www.facebook.com/${handle}` : `https://www.linkedin.com/in/${handle}`;
      }
      if (!/^https:\/\/([a-z0-9-]+\.)*(instagram|facebook|linkedin)\.com\//i.test(v.replace(/^http:/i, "https:"))) return { data, error: `Odkaz na ${f} nevypadá správně.` };
      v = v.replace(/^http:/i, "https:");
    }
    if (v && f === "languages") v = v.split(/[,;]/).map((s) => s.trim()).filter(Boolean).join(", ");
    if (v && f === "bio") v = v.slice(0, 1200);
    data[f] = v;
  }
  return { data };
}

function profileError(p: ReturnType<typeof readProfile>, phoneNeeded = true) {
  if (!p.name) return "Vyplňte jméno.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return "E-mail nevypadá správně.";
  if (!p.phone && phoneNeeded) return "Vyplňte telefon, zobrazuje se u inzerátů a posílá se na portály.";
  return null;
}

async function photoFrom(fd: FormData, current: string | null) {
  if (fd.get("remove_photo") === "on") return null;
  const urls = await storeUploads([fd.get("photo") as File].filter(Boolean));
  return urls[0] ?? current;
}

export async function saveUserAction(_prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireOwner();
  const id = Number(fd.get("id")) || undefined;
  const p = readProfile(fd);
  const asked = String(fd.get("role"));
  const role: Role = asked === "owner" || asked === "admin" ? asked : "broker";
  const err = profileError(p, role !== "admin" || fd.get("public") === "on");
  if (err) return { error: err };
  const active = fd.get("active") === "on";
  const existing = id ? getUser(id) : null;
  if (id && !existing) return { error: "Účet už neexistuje." };
  if (existing && !canManageUser(me, existing)) return { error: "Účet majitele může měnit jen majitel." };
  if (role === "owner" && !canManageUser(me, { role })) return { error: "Roli majitele může přidělit jen majitel." };
  if (existing && existing.role === "owner" && (role !== "owner" || !active) && countOwners() <= 1)
    return { error: "Kancelář musí mít aspoň jednoho aktivního majitele." };
  if (existing?.id === me.id && !active) return { error: "Vlastní účet si vypnout nemůžete." };
  let photo: string | null;
  try {
    photo = await photoFrom(fd, existing?.photo_url ?? null);
  } catch (e) {
    return { error: `Fotku se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }
  // the share follows the experience level; "individual" lets the owner type any percentage
  const levelId = Number(fd.get("level_id")) || null;
  const level = levelId ? getLevel(levelId) : null;
  if (levelId && !level) return { error: "Vybraná úroveň už neexistuje." };
  const share = level ? level.share_pct : Number(String(fd.get("commission_share") ?? "50").replace(",", "."));
  if (!Number.isFinite(share) || share < 0 || share > 100) return { error: "Podíl z provize musí být 0 až 100 %." };
  const extras = readExtras(fd, [...PUBLIC_FIELDS, ...RECORD_FIELDS, ...OWNER_FIELDS]);
  if (extras.error) return { error: extras.error };
  const data = { ...p, ...extras.data, role, active, public: fd.get("public") === "on", photo_url: photo, commission_share: share, level_id: level?.id ?? null };
  try {
    if (existing) {
      updateUser(existing.id, data);
      audit(me, "Úprava účtu", p.name, changes(existing, data, USER_LABELS));
    } else {
      const pw = String(fd.get("password") ?? "");
      if (pw.length < MIN_PASSWORD) return { error: `Heslo musí mít aspoň ${MIN_PASSWORD} znaků.` };
      const newId = await createUser(data, pw);
      audit(me, "Založen účet", p.name, ROLES[role]);
      revalidatePath("/", "layout");
      redirect(`/admin/makleri/${newId}?ulozeno=1`);
    }
  } catch (e) {
    if (e instanceof Error && /UNIQUE/.test(e.message)) return { error: "Tenhle e-mail už má jiný účet." };
    throw e;
  }
  const moveTo = Number(fd.get("reassign_to"));
  if (existing && !active && moveTo && moveTo !== existing.id) {
    reassignListings(existing.id, moveTo);
    audit(me, "Převod inzerátů", `${existing.name} → ${getUser(moveTo)?.name ?? moveTo}`);
  }
  revalidatePath("/", "layout");
  return { ok: "Uloženo." };
}

export async function resetPasswordAction(_prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireOwner();
  const id = Number(fd.get("id"));
  const pw = String(fd.get("password") ?? "");
  if (pw.length < MIN_PASSWORD) return { error: `Heslo musí mít aspoň ${MIN_PASSWORD} znaků.` };
  const u = getUser(id);
  if (!u) return { error: "Účet neexistuje." };
  if (!canManageUser(me, u)) return { error: "Heslo majitele může změnit jen majitel." };
  await setPassword(id, pw);
  audit(me, "Nové heslo pro účet", u.name);
  return { ok: "Heslo nastaveno. Na všech zařízeních se teď musí přihlásit znovu." };
}

export async function saveOwnProfileAction(_prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireUser();
  const p = readProfile(fd);
  const err = profileError(p, me.role !== "admin" || !!me.public);
  if (err) return { error: err };
  let photo: string | null;
  try {
    photo = await photoFrom(fd, me.photo_url);
  } catch (e) {
    return { error: `Fotku se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }
  const extras = readExtras(fd, [...PUBLIC_FIELDS, ...RECORD_FIELDS]); // owner-only fields never come from here
  if (extras.error) return { error: extras.error };
  try {
    const data = { ...p, ...extras.data, photo_url: photo };
    updateUser(me.id, data);
    audit(me, "Úprava vlastního profilu", p.name, changes(me, data, USER_LABELS));
  } catch (e) {
    if (e instanceof Error && /UNIQUE/.test(e.message)) return { error: "Tenhle e-mail už má jiný účet." };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Profil uložen. Kontakt se propsal do všech vašich inzerátů." };
}

export async function changeOwnPasswordAction(_prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireUser();
  const current = String(fd.get("current") ?? "");
  const pw = String(fd.get("password") ?? "");
  if (!take("own-password", String(me.id), 10, QUARTER)) return { error: TOO_MANY };
  if (!(await authenticate(me.email, current))) return { error: "Současné heslo nesedí." };
  if (pw.length < MIN_PASSWORD) return { error: `Nové heslo musí mít aspoň ${MIN_PASSWORD} znaků.` };
  if (pw !== String(fd.get("password2") ?? "")) return { error: "Nová hesla se neshodují." };
  await setPassword(me.id, pw);
  const fresh = getUser(me.id)!;
  await signIn(fresh.id, fresh.session_epoch);
  audit(me, "Změna vlastního hesla", me.name);
  return { ok: "Heslo změněno. Ostatní přihlášená zařízení byla odhlášena." };
}

/* ---------- experience levels (owner) ---------- */

export async function saveLevelAction(_prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireOwner();
  const id = Number(fd.get("id")) || undefined;
  const name = String(fd.get("name") ?? "").trim();
  const share = Number(String(fd.get("share_pct") ?? "").replace(",", "."));
  if (!name) return { error: "Pojmenujte úroveň." };
  if (!Number.isFinite(share) || share < 0 || share > 100) return { error: "Podíl musí být 0 až 100 %." };
  if (id && !getLevel(id)) return { error: "Úroveň už neexistuje." };
  saveLevel({ id, name, share_pct: share });
  audit(me, id ? "Úprava úrovně" : "Nová úroveň", name, `Podíl ${share} %`);
  revalidatePath("/admin/makleri");
  return { ok: id ? "Uloženo. Makléřům na této úrovni se podíl změnil pro nové obchody." : "Úroveň přidána.", n: Date.now() };
}

export async function deleteLevelAction(fd: FormData) {
  const me = await requireOwner();
  const lv = getLevel(Number(fd.get("id")));
  if (!lv) return;
  deleteLevel(lv.id);
  audit(me, "Smazána úroveň", lv.name);
  revalidatePath("/admin/makleri");
}

/* ---------- quick status: reserve / back on offer / realised ---------- */

export async function setStatusAction(fd: FormData) {
  const me = await requireUser();
  const l = getListing(Number(fd.get("id")));
  const status = String(fd.get("status"));
  if (!l || !canEdit(me, l) || !["active", "reserved", "sold", "paused", "cancelled"].includes(status)) return;
  const rate = status === "sold" ? await eurRate() : null;
  setListingStatus(l.id, status as "active" | "reserved" | "sold" | "paused" | "cancelled");
  audit(me, "Změna stavu inzerátu", listingName(l), changes(l, { status }, { status: "stav" }, { status: STATUSES }));
  followStatus(l.id, l.status, rate, me.id); // realised: the expected commission becomes a deal and shows in Výkon
  await syncListing(l.id); // reserved stays on the portals; realised, odloženo and storno are taken off
  revalidatePath("/", "layout");
  redirect(`/admin/inzeraty/${l.id}?stav=${status}`);
}

/* ---------- Poski REAL ---------- */

/** Buttons on /admin/poski. A long job (the first import with all photos) goes on after the page returns. */
export async function poskiJobAction(fd: FormData) {
  const me = await requireOwner();
  const job = String(fd.get("job"));
  if (job !== "check" && job !== "import" && job !== "leads" && job !== "send") return;
  const { startPoski } = await import("@/lib/poski/jobs");
  audit(me, "Poski REAL", { check: "Kontrola spojení", import: "Načtení inzerátů", leads: "Načtení poptávek", send: "Odeslání inzerátů" }[job]);
  await Promise.race([startPoski(job), new Promise((r) => setTimeout(r, 12_000))]);
  revalidatePath("/", "layout");
  redirect("/admin/poski");
}

/** Take a Poski listing into this admin (the import stops overwriting it), or hand it back to Poski. */
export async function poskiSourceAction(fd: FormData) {
  const me = await requireOwner();
  const id = Number(fd.get("id"));
  const to = fd.get("to") === "poski" ? "poski" : "lumax";
  const l = getListing(id);
  if (l?.poski_id) {
    saveListing({ ...l, id: l.id, source: to });
    audit(me, to === "poski" ? "Inzerát vrácen do Poski" : "Inzerát převzat z Poski", listingName(l));
    await syncListing(l.id);
  }
  revalidatePath(`/admin/inzeraty/${id}`);
}

/* ---------- web content (owner): reviews, figures, reels, mortgage calculator, case study ---------- */

export type WebState = { error?: string; ok?: string; before?: string[] } | null;

const parseRows = <T,>(fd: FormData, key: string): T[] => {
  try {
    const v = JSON.parse(String(fd.get(key) ?? "[]"));
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
};
const cut = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const httpUrl = (v: string) => (v && !/^https?:\/\//i.test(v) ? null : v);
const webDone = (me: User, what: string, msg: string): WebState => {
  audit(me, "Úprava webu", what);
  revalidatePath("/", "layout");
  return { ok: msg };
};

export async function saveReviewsAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const rating = num(fd.get("rating"));
  const count = num(fd.get("count"));
  const url = cut(fd.get("url"), 500);
  if (rating !== null && (rating < 1 || rating > 5)) return { error: "Hodnocení musí být mezi 1 a 5." };
  if (httpUrl(url) === null) return { error: "Odkaz na Google musí začínat https://." };
  const items = parseRows<Record<string, unknown>>(fd, "items")
    .map((r) => ({ author: cut(r.author, 80), text: cut(r.text, 1500), date: cut(r.date, 40), rating: Math.min(5, Math.max(1, Number(r.rating) || 5)) }))
    .filter((r) => r.author && r.text)
    .slice(0, 12);
  setContent("reviews", { rating, count: count !== null ? Math.round(count) : null, url, items });
  return webDone(me, "Recenze", "Recenze jsou uložené.");
}

export async function saveStatsAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const rows = parseRows<Record<string, unknown>>(fd, "items")
    .map((r) => ({ value: cut(r.value, 24), label: cut(r.label, 70) }))
    .filter((r) => r.value && r.label);
  if (rows.length > 6) return { error: "Na web se vejdou nejvýš 4 až 6 čísel." };
  setContent("stats", rows);
  return webDone(me, "Čísla", "Čísla jsou uložená.");
}

export async function saveReelsAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent, reelSource } = await import("@/lib/content");
  const rows = parseRows<Record<string, unknown>>(fd, "items")
    .map((r) => ({ url: cut(r.url, 500), title: cut(r.title, 80) }))
    .filter((r) => r.url);
  const bad = rows.find((r) => !reelSource(r.url));
  if (bad) return { error: `Tento odkaz neumíme přehrát: ${bad.url}. Vložte odkaz na reel z Instagramu, video z TikToku nebo YouTube Shorts, nebo video nahrajte.` };
  setContent("reels", rows.slice(0, 8));
  return webDone(me, "Videa", "Videa jsou uložená.");
}

export async function saveTeamPhotoAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { getContent, setContent } = await import("@/lib/content");
  try {
    const url = await photoFrom(fd, getContent("team").url);
    setContent("team", { url });
    return webDone(me, "Fotka týmu", url ? "Fotka týmu je na webu." : "Uloženo. Bez nahrané fotky je na úvodní stránce společný obrázek týmu a v O nás zástupná fotka.");
  } catch (e) {
    return { error: `Fotku se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }
}

const PHONE = /^\+?[\d\s()/-]{9,22}$/;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** People without an account and the order of the whole team. Rows of accounts only keep their place. */
export async function savePeopleAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const { isAccountKey, teamRows } = await import("@/lib/team");
  type Row = import("@/lib/content").Person & { drop?: boolean };
  const before = new Map(teamRows().map((r) => [r.key, r]));
  const rows = parseRows<Row>(fd, "items").slice(0, 60);
  const seen = new Set<string>();
  const list: import("@/lib/content").Person[] = [];
  for (const r of rows) {
    const key = cut(r.key, 40);
    if (!/^[\w-]+$/.test(key) || seen.has(key)) return { error: "Seznam se načetl špatně. Obnovte stránku a zkuste to znovu." };
    seen.add(key);
    const old = before.get(key);
    if (isAccountKey(key) || old?.account) {
      // switched off in the meantime: nothing to keep a place for
      if (old) list.push({ key, name: old.name, title: old.title, phone: "", email: "", photo_url: old.photo_url, hidden: false });
      continue;
    }
    const p = { key, name: cut(r.name, 80), title: cut(r.title, 80), phone: cut(r.phone, 30), email: cut(r.email, 120), hidden: r.hidden === true };
    const file = fd.get(`photo-${key}`);
    const hasFile = file instanceof File && file.size > 0;
    if (!p.name && !p.title && !p.phone && !p.email && !hasFile) continue; // an empty new row
    if (!p.name) return { error: "U jednoho člověka chybí jméno." };
    if (!p.title) return { error: `${p.name}: doplňte funkci, třeba „realitní makléř“.` };
    if (p.phone && !PHONE.test(p.phone)) return { error: `${p.name}: telefon nemá správný tvar. Vzor: +420 777 123 456` };
    if (p.email && !MAIL.test(p.email)) return { error: `${p.name}: e-mail nemá správný tvar.` };
    if (hasFile && !file.type.startsWith("image/")) return { error: `${p.name}: fotka musí být obrázek (JPG, PNG nebo WebP).` };
    list.push({ ...p, photo_url: r.drop ? null : (old?.photo_url ?? null) });
  }
  // everything is valid, only now are the photos stored
  try {
    for (const p of list) {
      const file = fd.get(`photo-${p.key}`);
      if (!isAccountKey(p.key) && file instanceof File && file.size > 0) p.photo_url = (await storeUploads([file]))[0] ?? p.photo_url;
    }
  } catch (e) {
    return { error: `Fotku se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }
  setContent("people", list);
  return webDone(me, "Tým", "Uloženo. Tým na webu je aktuální.");
}

export async function saveOfficeAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { getContent, setContent } = await import("@/lib/content");
  const { addressSpot } = await import("@/lib/geocode");
  const old = getContent("office");
  const o = { ...old, phone: cut(fd.get("phone"), 30), email: cut(fd.get("email"), 120), street: cut(fd.get("street"), 100), city: cut(fd.get("city"), 100) };
  if (!PHONE.test(o.phone)) return { error: "Telefon nemá správný tvar. Vzor: +420 777 123 456" };
  if (!MAIL.test(o.email)) return { error: "E-mail nemá správný tvar." };
  if (!o.street) return { error: "Doplňte ulici a číslo." };
  if (!/^\d{3} \d{2} \S/.test(o.city)) return { error: "Město pište i s PSČ, třeba „551 01 Jaroměř“." };
  for (const [k, host, name] of [
    ["facebook", "facebook.com", "Facebook"],
    ["instagram", "instagram.com", "Instagram"],
    ["tiktok", "tiktok.com", "TikTok"],
  ] as const) {
    const v = cut(fd.get(k), 300);
    if (v && !new RegExp(`^https://([\\w-]+\\.)*${host.replace(".", "\\.")}/`, "i").test(v)) return { error: `${name}: vložte celý odkaz na profil, začíná https://www.${host}/` };
    o[k] = v;
  }
  const spot = cut(fd.get("spot"), 60);
  const typed = spot.match(/^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/);
  if (spot && !typed) return { error: "Poloha na mapě: dvě čísla oddělená čárkou, třeba 50.34555, 15.91045." };
  const moved = o.street !== old.street || o.city !== old.city;
  if (typed && (Number(typed[1]) !== old.lat || Number(typed[2]) !== old.lng)) {
    o.lat = Number(typed[1]);
    o.lng = Number(typed[2]);
  } else if (moved || !typed) {
    const hit = await addressSpot(o.street, o.city.replace(/^\d{3} \d{2} /, ""));
    if (!hit) return { error: "Adresu se nepodařilo najít na mapě, nic se neuložilo. Zkontrolujte ji, nebo doplňte polohu z Google Map." };
    o.lat = hit.lat;
    o.lng = hit.lng;
  }
  setContent("office", o);
  return webDone(me, "Kontakty", "Uloženo. Kontakty jsou na celém webu aktuální.");
}

export async function saveMortgageAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const rate = num(fd.get("rate"));
  const ltv = num(fd.get("ltv")) ?? 80;
  const years = num(fd.get("years")) ?? 30;
  const url = cut(fd.get("url"), 500);
  if (rate !== null && (rate <= 0 || rate > 20)) return { error: "Sazba musí být mezi 0 a 20 %." };
  if (ltv < 50 || ltv > 90) return { error: "Výše úvěru musí být mezi 50 a 90 % ceny." };
  if (![15, 20, 25, 30].includes(years)) return { error: "Doba splácení: 15, 20, 25 nebo 30 let." };
  if (httpUrl(url) === null) return { error: "Odkaz na poradce musí začínat https://." };
  setContent("mortgage", { rate, ltv, years, advisor: cut(fd.get("advisor"), 80), phone: cut(fd.get("phone"), 30), url });
  return webDone(me, "Hypoteční kalkulačka", rate ? "Kalkulačka je uložená a zobrazuje se u českých nabídek na prodej." : "Uloženo. Bez sazby se kalkulačka na webu nezobrazí.");
}

/** IDs of the measuring and advertising services; every value must have its exact shape before it reaches a page. */
export async function saveTrackingAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const { TRACKING_FIELDS, TRACKING_KEYS, measures } = await import("@/lib/tracking");
  const t = {} as import("@/lib/tracking").Tracking;
  for (const k of TRACKING_KEYS) {
    let v = cut(fd.get(k), 400);
    // people paste the whole <meta … content="…"> tag, or "AW-123/label" as a label
    if (k.startsWith("verify")) v = v.match(/content=["']([^"']+)["']/i)?.[1] ?? v;
    if (k === "gadsLead" || k === "gadsCall") v = v.split("/").pop()!.trim();
    if (["ga4", "gads", "gtm", "tiktok"].includes(k)) v = v.toUpperCase();
    const f = TRACKING_FIELDS[k];
    if (v && !f.re.test(v)) return { error: `${f.label}: hodnota nemá správný tvar. Vzor: ${f.sample}` };
    t[k] = v;
  }
  if ((t.gadsLead || t.gadsCall) && !t.gads) return { error: "Ke štítkům konverzí doplňte i ID Google Ads (AW-…)." };
  setContent("tracking", t);
  return webDone(me, "Měření a reklama", measures(t) ? "Uloženo. Web měří návštěvníky, kteří dají souhlas v cookie liště." : "Uloženo. Bez ID se nic neměří a cookie lišta se neukazuje.");
}

export async function saveCaseAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { setContent } = await import("@/lib/content");
  const listingId = num(fd.get("listing_id"));
  if (listingId && !getListing(listingId)) return { error: "Vybraná nemovitost neexistuje." };
  const kept = parseRows<string>(fd, "before").filter((u) => typeof u === "string" && u.startsWith("/media/"));
  const added = await storeUploads(fd.getAll("before_files") as File[]);
  const facts = parseRows<Record<string, unknown>>(fd, "facts")
    .map((r) => ({ value: cut(r.value, 24), label: cut(r.label, 70) }))
    .filter((r) => r.value && r.label)
    .slice(0, 4);
  setContent("case", {
    listing_id: listingId || null,
    title: cut(fd.get("title"), 120),
    story: cut(fd.get("story"), 3000),
    before: [...kept, ...added].slice(0, 6),
    facts,
    quote: cut(fd.get("quote"), 600),
    quote_author: cut(fd.get("quote_author"), 80),
  });
  return { ...webDone(me, "Příklad prodeje", "Příklad prodeje je uložený."), before: [...kept, ...added].slice(0, 6) };
}

export async function watchdogActiveAction(fd: FormData) {
  const me = await requireOwner();
  const { setWatchdogActive } = await import("@/lib/watchdogs");
  setWatchdogActive(Number(fd.get("id")), fd.get("active") === "1");
  audit(me, fd.get("active") === "1" ? "Zájemce zapnut" : "Zájemce vypnut", `č. ${Number(fd.get("id"))}`);
  revalidatePath("/admin/poptavky");
}

export async function deleteWatchdogAction(fd: FormData) {
  const me = await requireOwner();
  const { deleteWatchdog } = await import("@/lib/watchdogs");
  const id = Number(fd.get("id"));
  deleteWatchdog(id);
  audit(me, "Zájemce smazán", `č. ${id}`);
  revalidatePath("/admin/poptavky");
}

export async function watchdogSentAction(fd: FormData) {
  await requireOwner();
  const { markSent } = await import("@/lib/watchdogs");
  markSent(Number(fd.get("id")));
  revalidatePath("/admin/poptavky");
}

/* ---------- texts and photos of the public pages ---------- */

/** One page at a time. A field equal to the original is not stored, so a later change of the original still reaches the web. */
export async function saveTextsAction(_p: WebState, fd: FormData): Promise<WebState> {
  const me = await requireOwner();
  const { overrides, saveOverrides, textPage } = await import("@/lib/texts");
  const page = textPage(String(fd.get("page")));
  if (!page) return { error: "Stránka neexistuje." };
  const all = { ...overrides() };
  const changed: string[] = [];
  const put = (key: string, label: string, v: string | null) => {
    if ((all[key] ?? null) === v) return;
    if (v === null) delete all[key];
    else all[key] = v;
    changed.push(label);
  };
  const photos: { key: string; label: string; file: File }[] = [];
  for (const f of page.fields) {
    if (f.kind === "photo") {
      const file = fd.get(`photo:${f.key}`);
      if (file instanceof File && file.size > 0) {
        if (!file.type.startsWith("image/")) return { error: `${f.label}: nahrajte obrázek (JPG, PNG nebo WebP).` };
        photos.push({ key: f.key, label: f.label, file });
      } else if (fd.get(`reset:${f.key}`) === "on") put(f.key, f.label, null);
      continue;
    }
    if (!fd.has(f.key)) continue;
    const v = String(fd.get(f.key)).replace(/\r\n/g, "\n").trim();
    if (v.length > f.max) return { error: `${f.label}: text je moc dlouhý, vejde se ${f.max} znaků.` };
    put(f.key, f.label, !v || v === f.text ? null : v);
  }
  try {
    for (const p of photos) {
      const url = (await storeUploads([p.file]))[0];
      if (!url) return { error: `${p.label}: soubor se nepodařilo přečíst.` };
      put(p.key, p.label, url);
    }
  } catch (e) {
    return { error: `Fotku se nepodařilo uložit: ${e instanceof Error ? e.message : e}` };
  }
  if (!changed.length) return { ok: "Nic se nezměnilo." };
  saveOverrides(all);
  audit(me, "Úprava textů webu", page.name, changed.join(", "));
  revalidatePath("/", "layout");
  return { ok: "Uloženo. Na webu je to hned." };
}
