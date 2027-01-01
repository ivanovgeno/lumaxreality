import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/* One SQLite file holds listings, photos, leads and the portal export state.
   The admin is the single source of truth; the website and every portal read from here. */

const DATA_DIR = process.env.LUMAX_DATA_DIR ?? path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "lumax.db");

declare global {
  // eslint-disable-next-line no-var
  var __lumaxDb: DatabaseSync | undefined;
}

function open(): DatabaseSync {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(db);
  return db;
}

export function db(): DatabaseSync {
  if (!globalThis.__lumaxDb) globalThis.__lumaxDb = open();
  return globalThis.__lumaxDb;
}

export const dataDir = DATA_DIR;

function migrate(db: DatabaseSync) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS listings (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    number        TEXT NOT NULL UNIQUE,          -- číslo zakázky, e.g. 0094
    slug          TEXT NOT NULL UNIQUE,
    status        TEXT NOT NULL DEFAULT 'draft', -- draft | active | reserved | sold | archived
    offer         TEXT NOT NULL,                 -- sale | rent
    category      TEXT NOT NULL,                 -- flat | house | land | commercial | recreation | other
    subtype       TEXT,
    country       TEXT NOT NULL DEFAULT 'CZ',    -- CZ | EG
    region        TEXT,
    city          TEXT NOT NULL,
    district      TEXT,
    street        TEXT,
    hide_street   INTEGER NOT NULL DEFAULT 0,
    lat           REAL,
    lng           REAL,
    price         INTEGER,
    currency      TEXT NOT NULL DEFAULT 'CZK',   -- CZK | EUR
    price_unit    TEXT NOT NULL DEFAULT 'total', -- total | month
    price_note    TEXT,
    price_hidden  INTEGER NOT NULL DEFAULT 0,    -- "cena u makléře"
    title         TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    title_en      TEXT,
    description_en TEXT,
    area_usable   REAL,
    area_plot     REAL,
    area_built    REAL,
    disposition   TEXT,                          -- 2+kk, 3+1, …
    floor         INTEGER,
    floors_total  INTEGER,
    condition     TEXT,                          -- new | very_good | good | before_renovation | after_renovation | in_construction
    construction  TEXT,                          -- brick | panel | wood | mixed | stone | other
    ownership     TEXT,                          -- personal | cooperative | state
    energy_class  TEXT,                          -- A … G
    furnished     TEXT,                          -- yes | no | partly
    features      TEXT NOT NULL DEFAULT '[]',    -- JSON array of feature keys
    year_built    INTEGER,
    video_url     TEXT,
    tour_url      TEXT,
    featured      INTEGER NOT NULL DEFAULT 0,
    broker_name   TEXT NOT NULL DEFAULT 'Maxmilian Dlabola',
    broker_phone  TEXT NOT NULL DEFAULT '+420 733 509 348',
    broker_email  TEXT NOT NULL DEFAULT 'dlabola@lumaxreality.cz',
    portals       TEXT NOT NULL DEFAULT '["sreality","idnes","feed","propertyfinder"]',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
    published_at  TEXT,
    closed_at     TEXT
  );
  CREATE INDEX IF NOT EXISTS listings_status ON listings(status, country, offer, category);

  CREATE TABLE IF NOT EXISTS images (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id  INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    url         TEXT NOT NULL,
    alt         TEXT,
    position    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS images_listing ON images(listing_id, position);

  CREATE TABLE IF NOT EXISTS portal_exports (
    listing_id  INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    portal      TEXT NOT NULL,
    state       TEXT NOT NULL,                  -- queued | live | in_feed | removed | dry_run | error | skipped
    remote_id   TEXT,
    message     TEXT,
    payload     TEXT,
    synced_at   TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (listing_id, portal)
  );

  CREATE TABLE IF NOT EXISTS export_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id  INTEGER,
    portal      TEXT NOT NULL,
    action      TEXT NOT NULL,
    ok          INTEGER NOT NULL,
    message     TEXT,
    at          TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS leads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    kind        TEXT NOT NULL,                  -- sell | contact | enquiry | estimate | buyer
    listing_id  INTEGER REFERENCES listings(id) ON DELETE SET NULL,
    name        TEXT NOT NULL,
    phone       TEXT,
    email       TEXT,
    message     TEXT,
    payload     TEXT NOT NULL DEFAULT '{}',
    handled     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Brokers and the office owner. role: owner and admin (see and manage everything; the owner's account is changed only by an owner) | broker (own listings only)
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name          TEXT NOT NULL,
    phone         TEXT NOT NULL DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'broker',
    title         TEXT NOT NULL DEFAULT 'realitní makléř',
    photo_url     TEXT,
    password_hash TEXT NOT NULL,
    active        INTEGER NOT NULL DEFAULT 1,
    public        INTEGER NOT NULL DEFAULT 1,       -- shown on the website team list
    session_epoch INTEGER NOT NULL DEFAULT 0,       -- bump to sign the user out everywhere
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `);
  const cols = (db.prepare("PRAGMA table_info(listings)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("broker_id")) {
    db.exec("ALTER TABLE listings ADD COLUMN broker_id INTEGER REFERENCES users(id) ON DELETE SET NULL");
    db.exec("CREATE INDEX IF NOT EXISTS listings_broker ON listings(broker_id)");
  }
  const ucols = (db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map((c) => c.name);
  if (!ucols.includes("commission_share")) {
    // the broker's percentage of the net commission; the rest stays with the office
    db.exec("ALTER TABLE users ADD COLUMN commission_share REAL NOT NULL DEFAULT 50");
  }
  db.exec(`
  -- Closed business: one row per reservation / contract. Money in CZK without VAT.
  CREATE TABLE IF NOT EXISTS deals (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    broker_id         INTEGER NOT NULL REFERENCES users(id),
    listing_id        INTEGER REFERENCES listings(id) ON DELETE SET NULL,
    title             TEXT NOT NULL,
    kind              TEXT NOT NULL DEFAULT 'sale',     -- sale | rent
    status            TEXT NOT NULL DEFAULT 'reserved', -- reserved | signed | paid | payout | cancelled
    price             INTEGER,                          -- agreed price
    commission_seller INTEGER NOT NULL DEFAULT 0,       -- from the seller / landlord
    commission_buyer  INTEGER NOT NULL DEFAULT 0,       -- from the buyer / tenant
    share_pct         REAL NOT NULL,                    -- broker share frozen at the time of the deal
    client            TEXT,
    signed_at         TEXT NOT NULL,                    -- the deal counts into this date's period
    paid_at           TEXT,
    payout_at         TEXT,
    note              TEXT,
    created_at        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS deals_broker ON deals(broker_id, signed_at);

  -- Money spent: tied to a listing it is taken off that listing's commission before the split.
  -- Internal only: the commission the office expects from a listing before any deal exists.
  -- Kept out of the listings table so it can never reach the web, the feeds or the portals.
  CREATE TABLE IF NOT EXISTS listing_forecast (
    listing_id   INTEGER PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
    seller_mode  TEXT NOT NULL DEFAULT 'pct',
    seller_value REAL,
    buyer_mode   TEXT NOT NULL DEFAULT 'czk',
    buyer_value  REAL,
    note         TEXT,
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS costs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    broker_id   INTEGER NOT NULL REFERENCES users(id),
    listing_id  INTEGER REFERENCES listings(id) ON DELETE SET NULL,
    spent_at    TEXT NOT NULL,
    category    TEXT NOT NULL,
    amount      INTEGER NOT NULL,
    deductible  INTEGER NOT NULL DEFAULT 1,
    note        TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS costs_broker ON costs(broker_id, spent_at);
  CREATE INDEX IF NOT EXISTS costs_listing ON costs(listing_id);

  CREATE TABLE IF NOT EXISTS viewings (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    broker_id    INTEGER NOT NULL REFERENCES users(id),
    listing_id   INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    at           TEXT NOT NULL,                     -- YYYY-MM-DDTHH:MM local time
    client_name  TEXT NOT NULL,
    client_phone TEXT,
    status       TEXT NOT NULL DEFAULT 'planned',   -- planned | done | cancelled | noshow
    outcome      TEXT,                              -- interest | offer | no
    note         TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS viewings_broker ON viewings(broker_id, at);
  CREATE INDEX IF NOT EXISTS viewings_listing ON viewings(listing_id, at);

  -- Experience levels; the owner sets the broker share for each, brokers inherit it.
  CREATE TABLE IF NOT EXISTS levels (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    share_pct REAL NOT NULL,
    sort      INTEGER NOT NULL DEFAULT 0
  );

  -- Private papers: contracts and documents of a listing, receipts of a cost. Files live in data/private, never under /media.
  CREATE TABLE IF NOT EXISTS documents (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id  INTEGER REFERENCES listings(id) ON DELETE CASCADE,
    cost_id     INTEGER REFERENCES costs(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL,
    title       TEXT NOT NULL,
    file        TEXT NOT NULL,
    mime        TEXT NOT NULL,
    size        INTEGER NOT NULL,
    uploaded_by INTEGER NOT NULL REFERENCES users(id),
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS documents_listing ON documents(listing_id);
  CREATE INDEX IF NOT EXISTS documents_cost ON documents(cost_id);
  `);
  const add = (table: string, col: string, def: string) => {
    const have = (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col);
    if (!have) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    return !have;
  };
  add("images", "kind", "TEXT NOT NULL DEFAULT 'photo'"); // photo | plan (floor plan, image or PDF)
  add("listings", "video_file", "TEXT");
  add("listings", "video_orientation", "TEXT NOT NULL DEFAULT 'landscape'"); // landscape (16:9) | portrait (9:16) // uploaded video under /media, besides or instead of video_url
  add("listings", "cz_seller", "INTEGER NOT NULL DEFAULT 0"); // Egypt: sold directly by a Czech owner
  add("listings", "source", "TEXT NOT NULL DEFAULT 'lumax'"); // lumax = edited here | poski = kept in Poski REAL and imported from its export
  add("listings", "poski_id", "TEXT"); // id_nabidka in Poski REAL; kept when a listing is taken over into this admin
  db.exec(`CREATE TABLE IF NOT EXISTS poski_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL DEFAULT (datetime('now')),
    ok INTEGER NOT NULL,
    created INTEGER NOT NULL DEFAULT 0,
    updated INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    message TEXT
  )`);
  db.exec(`
  -- Editable web content (reviews, figures, reels, mortgage calculator, case study): key -> JSON
  CREATE TABLE IF NOT EXISTS site_content (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Buyers who asked to be told about new listings matching a search ("hlídací pes")
  CREATE TABLE IF NOT EXISTS watchdogs (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    email        TEXT NOT NULL COLLATE NOCASE,
    name         TEXT,
    query        TEXT NOT NULL,                 -- the /nabidka search string, e.g. country=CZ&category=house
    label        TEXT NOT NULL,                 -- human summary of the search
    source       TEXT NOT NULL DEFAULT 'search',-- search | reserved (asked on a reserved listing)
    listing_id   INTEGER REFERENCES listings(id) ON DELETE SET NULL,
    token        TEXT NOT NULL UNIQUE,          -- unsubscribe link
    active       INTEGER NOT NULL DEFAULT 1,
    last_sent_at TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS watchdogs_active ON watchdogs(active, email);

  -- Place names turned into map coordinates once (OpenStreetMap Nominatim), so a page view never waits twice
  CREATE TABLE IF NOT EXISTS geocode_cache (
    q          TEXT PRIMARY KEY,
    lat        REAL,
    lng        REAL,
    at         TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `);
  db.exec(`
  -- Attempts to sign in or send a form, counted per fingerprint of the address (src/lib/limits.ts)
  CREATE TABLE IF NOT EXISTS attempts (k TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS attempts_k ON attempts(k, at);
  CREATE INDEX IF NOT EXISTS attempts_at ON attempts(at);
  -- Who did what in the administration (src/lib/audit.ts)
  CREATE TABLE IF NOT EXISTS audit (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    at        TEXT NOT NULL DEFAULT (datetime('now')),
    user_id   INTEGER,                       -- no foreign key: the record outlives the account
    user_name TEXT NOT NULL,
    action    TEXT NOT NULL,
    target    TEXT,
    detail    TEXT
  );
  CREATE INDEX IF NOT EXISTS audit_user ON audit(user_id, id);
  -- Access to outside services and their state (src/lib/settings.ts); conf:* values are encrypted
  CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    user_name  TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  -- XML feeds for further portals, each with an address of its own (src/lib/partner-feeds.ts)
  CREATE TABLE IF NOT EXISTS partner_feeds (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    format     TEXT NOT NULL DEFAULT 'lumax',
    country    TEXT NOT NULL DEFAULT '',     -- '' = both markets
    token      TEXT NOT NULL UNIQUE,
    active     INTEGER NOT NULL DEFAULT 1,
    hits       INTEGER NOT NULL DEFAULT 0,
    last_at    TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `);
  // two-step sign-in (src/lib/totp.ts); never part of the columns read with a user
  add("users", "totp_secret", "TEXT");
  add("users", "totp_on", "INTEGER NOT NULL DEFAULT 0");
  add("users", "totp_last", "INTEGER NOT NULL DEFAULT 0");
  add("users", "totp_recovery", "TEXT");
  add("watchdogs", "confirmed_at", "TEXT"); // the owner of the address pressed the button in our e-mail
  add("leads", "note", "TEXT"); // the office's own note, never leaves the administration
  add("leads", "broker_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL"); // written to this person directly from the team list
  add("leads", "to_name", "TEXT"); // who the visitor wrote to, also when the person has no account
  add("geocode_cache", "county", "TEXT"); // the okres of a town, for Poski REAL
  add("poski_runs", "kind", "TEXT NOT NULL DEFAULT 'import'"); // import | leads | send | check
  add("leads", "ext_id", "TEXT"); // number of an enquiry brought from Poski REAL, so it is never added twice
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS leads_ext ON leads(ext_id) WHERE ext_id IS NOT NULL");
  // how often a listing was seen on each portal, as Poski REAL reports it
  db.exec(`CREATE TABLE IF NOT EXISTS poski_stats (
    listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    day        TEXT NOT NULL,
    portal     TEXT NOT NULL,
    views      INTEGER NOT NULL,
    PRIMARY KEY (listing_id, day, portal)
  )`);
  add("costs", "batch", "TEXT");
  add("costs", "vat_rate", "INTEGER NOT NULL DEFAULT 0"); // 21 | 12 | 0
  add("costs", "vat", "INTEGER NOT NULL DEFAULT 0"); // VAT in CZK; amount stays the base without VAT
  add("costs", "supplier", "TEXT");
  add("costs", "invoice_no", "TEXT"); // several services billed on one invoice share a batch id and its receipt
  // broker profile: shown on the web / office records / owner-only
  for (const col of ["bio", "languages", "region", "instagram", "facebook", "linkedin", "whatsapp",
    "ico", "dic", "address", "bank_account", "qualification_no", "qualification_until", "insurance", "insurance_until",
    "started_at", "internal_note"]) add("users", col, "TEXT");
  add("documents", "user_id", "INTEGER REFERENCES users(id) ON DELETE CASCADE"); // the broker's own papers (cooperation contract, qualification, insurance)
  add("users", "level_id", "INTEGER REFERENCES levels(id) ON DELETE SET NULL");
  // how each commission was entered: czk | eur | pct (of the agreed price); the CZK result stays in commission_*
  if (add("deals", "seller_mode", "TEXT NOT NULL DEFAULT 'czk'")) db.exec("UPDATE deals SET seller_mode = 'czk'");
  if (add("deals", "seller_value", "REAL")) db.exec("UPDATE deals SET seller_value = commission_seller");
  add("deals", "buyer_mode", "TEXT NOT NULL DEFAULT 'czk'");
  if (add("deals", "buyer_value", "REAL")) db.exec("UPDATE deals SET buyer_value = commission_buyer");
  add("deals", "price_currency", "TEXT NOT NULL DEFAULT 'CZK'");
  add("deals", "eur_rate", "REAL");
  add("deals", "auto", "INTEGER NOT NULL DEFAULT 0"); // 1 = founded by marking the listing as realised, not yet touched by hand
  const levels = (db.prepare("SELECT COUNT(*) AS n FROM levels").get() as { n: number }).n;
  if (!levels) {
    const ins = db.prepare("INSERT INTO levels (name, share_pct, sort) VALUES (?, ?, ?)");
    ins.run("Junior", 40, 1);
    ins.run("Makléř", 50, 2);
    ins.run("Senior", 60, 3);
  }
}
