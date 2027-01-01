"use client";

import { CZ_REGIONS, regionOf } from "@/lib/regions";
import { useActionState, useRef, useState } from "react";
import { saveListingAction, type SaveState } from "../../actions";
import {
  CATEGORIES,
  CONDITIONS,
  CONSTRUCTIONS,
  DISPOSITIONS,
  ENERGY,
  FEATURES,
  FURNISHED,
  OWNERSHIPS,
  PORTALS,
  POSKI_HANDLED,
  type PortalKey,
  STATUSES,
} from "@/lib/codebook";
import type { Listing } from "@/lib/listings";
import { IconDown, IconTrash, IconUp } from "@/components/icons";
import { MatterportField, PlansField, VideoField } from "./MediaFields";
import { ExpectedCommission } from "../../FinanceForms";
import type { CommissionMode } from "@/lib/commission";

export type ForecastDraft = { seller_mode: CommissionMode; seller_value: number | null; buyer_mode: CommissionMode; buyer_value: number | null; note: string | null } | null;

type Draft = Partial<Listing>;

function Select({ name, label, value, options, empty }: { name: string; label: string; value?: string | null; options: Record<string, string> | readonly string[]; empty?: string }) {
  const entries = Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options);
  return (
    <label className="field-l">
      <span>{label}</span>
      <select name={name} defaultValue={value ?? ""}>
        {empty !== undefined ? <option value="">{empty}</option> : null}
        {entries.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function Input({ name, label, value, type = "text", hint, required, inputMode }: { name: string; label: string; value?: string | number | null; type?: string; hint?: string; required?: boolean; inputMode?: "numeric" | "decimal" }) {
  return (
    <label className="field-l">
      <span>
        {label}
        {required ? <em> *</em> : null}
      </span>
      <input name={name} type={type} defaultValue={value ?? ""} required={required} inputMode={inputMode} />
      {hint ? <small className="adm-hint">{hint}</small> : null}
    </label>
  );
}

export type BrokerOption = { id: number; name: string; phone: string; active: number };

export function ListingEditor({
  l,
  isOwner,
  me,
  brokers,
  forecast,
  eurRate,
  sharePct,
}: {
  l: Draft;
  isOwner: boolean;
  me: BrokerOption;
  brokers: BrokerOption[];
  forecast: ForecastDraft;
  eurRate: number | null;
  sharePct: number;
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveListingAction, null);
  const [images, setImages] = useState<{ url: string; alt?: string | null }[]>(l.images?.map((i) => ({ url: i.url, alt: i.alt })) ?? []);
  const [newFiles, setNewFiles] = useState<string[]>([]);
  const [country, setCountry] = useState(l.country ?? "CZ");
  const fileRef = useRef<HTMLInputElement>(null);

  const move = (i: number, d: number) =>
    setImages((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <form action={action} className="adm-editor">
      {l.id ? <input type="hidden" name="id" value={l.id} /> : null}
      <input type="hidden" name="images" value={JSON.stringify(images)} />

      <div className="adm-savebar">
        <div>
          <h1>{l.id ? l.title : "Nový inzerát"}</h1>
          {l.number ? <span className="tnum">Číslo zakázky {l.number}</span> : <span>Číslo se přidělí při uložení</span>}
        </div>
        <div className="adm-actions">
          <label className="field-l adm-inline">
            <span className="sr-only">Stav</span>
            <select name="status" defaultValue={l.status ?? "draft"}>
              {Object.entries(STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-gold" type="submit" disabled={pending}>
            {pending ? "Ukládám a odesílám…" : "Uložit a publikovat"}
          </button>
        </div>
      </div>
      {state?.error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}

      <fieldset className="adm-card" id="cast-zaklad">
        <legend>Základ</legend>
        <Input name="title" label="Název inzerátu" value={l.title} required hint="Jak se zobrazí na webu i na portálech, např. „Prodej rodinného domu 5+1, Jaroměř“." />
        <div className="adm-grid4">
          <Select name="offer" label="Typ obchodu" value={l.offer ?? "sale"} options={{ sale: "Prodej", rent: "Pronájem" }} />
          <Select name="category" label="Kategorie" value={l.category ?? "house"} options={CATEGORIES} />
          <label className="field-l">
            <span>Země</span>
            <select name="country" value={country} onChange={(e) => setCountry(e.target.value as "CZ" | "EG")}>
              <option value="CZ">Česká republika</option>
              <option value="EG">Egypt</option>
            </select>
          </label>
          <Select name="disposition" label="Dispozice" value={l.disposition} options={DISPOSITIONS} empty="—" />
        </div>
        {l.status === "sold" ? (
          <label className="field-l adm-narrow">
            <span>Datum realizace</span>
            <input type="month" name="closed_month" defaultValue={l.closed_at ? l.closed_at.slice(0, 7) : ""} />
            <small>Měsíc prodeje nebo pronájmu, ukáže se na stránce Realizováno. Prázdné = bez data.</small>
          </label>
        ) : null}
        {country === "EG" ? (
          <label className="adm-check adm-flag">
            <input type="checkbox" name="cz_seller" defaultChecked={!!l.cz_seller} />
            <span>
              <strong>Přímo od českého prodávajícího</strong>
              <small>Na webu se u nabídky ukáže zlatý štítek „Český majitel“.</small>
            </span>
          </label>
        ) : null}
        <label className="field-l">
          <span>Popis</span>
          <textarea name="description" defaultValue={l.description ?? ""} rows={10} />
        </label>
        {isOwner ? (
          <label className="adm-check">
            <input type="checkbox" name="featured" defaultChecked={!!l.featured} /> Doporučená nabídka (přednost na úvodní stránce)
          </label>
        ) : null}
      </fieldset>

      <fieldset className="adm-card" id="cast-cena">
        <legend>Cena</legend>
        <div className="adm-grid4">
          <Input name="price" label="Cena" value={l.price} inputMode="numeric" />
          <label className="field-l">
            <span>Měna</span>
            <select name="currency" defaultValue={l.currency ?? (country === "EG" ? "EUR" : "CZK")} key={country}>
              <option value="CZK">Kč</option>
              <option value="EUR">€</option>
            </select>
          </label>
          <Select name="price_unit" label="Za" value={l.price_unit ?? "total"} options={{ total: "Celkem", month: "Měsíc" }} />
          <Input name="price_note" label="Poznámka k ceně" value={l.price_note} hint="např. „včetně provize“" />
        </div>
        <label className="adm-check">
          <input type="checkbox" name="price_hidden" defaultChecked={!!l.price_hidden} /> Neuvádět cenu („Cena na vyžádání“)
        </label>
      </fieldset>

      <ExpectedCommission initial={forecast} price={l.price ?? null} currency={l.currency === "EUR" ? "EUR" : "CZK"} eurRate={eurRate} sharePct={sharePct} />

      <fieldset className="adm-card" id="cast-lokalita">
        <legend>Lokalita</legend>
        <div className="adm-grid4">
          <Input name="city" label={country === "EG" ? "Město (např. Hurghada)" : "Obec"} value={l.city} required />
          {country === "CZ" ? (
            <label className="field-l">
              <span>
                Kraj <em> *</em>
              </span>
              <select name="region" defaultValue={regionOf(l) ?? ""} required>
                <option value="">Vyberte kraj</option>
                {CZ_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <Input name="district" label={country === "EG" ? "Oblast / resort" : "Část obce"} value={l.district} />
          <Input name="street" label="Ulice" value={l.street} />
          <div className="adm-grid2">
            <Input name="lat" label="GPS šířka" value={l.lat} inputMode="decimal" />
            <Input name="lng" label="GPS délka" value={l.lng} inputMode="decimal" />
          </div>
        </div>
        <label className="adm-check">
          <input type="checkbox" name="hide_street" defaultChecked={!!l.hide_street} /> Ulici na webu nezobrazovat
        </label>
      </fieldset>

      <fieldset className="adm-card" id="cast-parametry">
        <legend>Parametry</legend>
        <div className="adm-grid4">
          <Input name="area_usable" label="Užitná plocha (m²)" value={l.area_usable} inputMode="decimal" />
          <Input name="area_plot" label="Plocha pozemku (m²)" value={l.area_plot} inputMode="decimal" />
          <Input name="area_built" label="Zastavěná plocha (m²)" value={l.area_built} inputMode="decimal" />
          <Input name="year_built" label="Rok výstavby" value={l.year_built} inputMode="numeric" />
          <Input name="floor" label="Podlaží" value={l.floor} inputMode="numeric" />
          <Input name="floors_total" label="Počet podlaží" value={l.floors_total} inputMode="numeric" />
          <Select name="condition" label="Stav" value={l.condition} options={CONDITIONS} empty="—" />
          <Select name="construction" label="Konstrukce" value={l.construction} options={CONSTRUCTIONS} empty="—" />
          <Select name="ownership" label="Vlastnictví" value={l.ownership} options={OWNERSHIPS} empty="—" />
          <Select name="furnished" label="Vybavení" value={l.furnished} options={FURNISHED} empty="—" />
          <Select name="energy_class" label="PENB" value={l.energy_class} options={ENERGY} empty="—" />
        </div>
        <div className="adm-checks">
          {Object.entries(FEATURES).map(([k, v]) => (
            <label key={k} className="adm-check">
              <input type="checkbox" name="features" value={k} defaultChecked={l.features?.includes(k as never)} /> {v}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="adm-card" id="cast-fotografie">
        <legend>Fotografie</legend>
        <p className="adm-hint">První fotografie je hlavní. Pořadí se přenese i na portály.</p>
        <ul className="adm-photos">
          {images.map((im, i) => (
            <li key={im.url}>
              <img src={im.url} alt="" />
              <div className="adm-photo-tools">
                <span className="tnum">{i + 1}</span>
                <button type="button" className="icon-btn" onClick={() => move(i, -1)} aria-label="Posunout dopředu" disabled={i === 0}>
                  <IconUp />
                </button>
                <button type="button" className="icon-btn" onClick={() => move(i, 1)} aria-label="Posunout dozadu" disabled={i === images.length - 1}>
                  <IconDown />
                </button>
                <button type="button" className="icon-btn" onClick={() => setImages((list) => list.filter((_, j) => j !== i))} aria-label="Odebrat fotografii">
                  <IconTrash />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <label className="adm-drop">
          <input
            ref={fileRef}
            type="file"
            name="files"
            accept="image/*"
            multiple
            onChange={(e) => setNewFiles(Array.from(e.target.files ?? []).map((f) => f.name))}
          />
          <span>{newFiles.length ? `Připraveno k nahrání: ${newFiles.length} fotografií (přidají se na konec)` : "Přidat fotografie: klikněte nebo je sem přetáhněte"}</span>
        </label>
      </fieldset>

      <PlansField initial={l.plans?.map((p) => ({ url: p.url, alt: p.alt })) ?? []} />
      <VideoField url={l.video_url} file={l.video_file} orientation={l.video_orientation} />
      <MatterportField value={l.tour_url} />

      {country === "EG" ? (
        <fieldset className="adm-card">
          <legend>Anglická verze (pro zahraniční portály)</legend>
          <Input name="title_en" label="Title" value={l.title_en} />
          <label className="field-l">
            <span>Description</span>
            <textarea name="description_en" defaultValue={l.description_en ?? ""} rows={6} />
          </label>
        </fieldset>
      ) : null}

      <fieldset className="adm-card" id="cast-portaly">
        <legend>Kam inzerát posílat</legend>
        <div className="adm-checks">
          {Object.entries(PORTALS).map(([k, p]) =>
            (p.countries as readonly string[]).includes(country) && !(k === "poski" && l.source === "poski") ? (
              <label key={k} className="adm-check">
                <input
                  type="checkbox"
                  name="portals"
                  value={k}
                  defaultChecked={l.portals ? l.portals.includes(k as never) : k !== "poski"}
                  disabled={l.source === "poski" && POSKI_HANDLED.includes(k as PortalKey)}
                />{" "}
                {p.label}
                {l.source === "poski" && POSKI_HANDLED.includes(k as PortalKey) ? <small> · posílá Poski REAL</small> : null}
              </label>
            ) : null,
          )}
        </div>
        <p className="adm-hint">Po uložení se aktivní inzerát sám odešle na zaškrtnuté portály. Když ho přepnete na Prodáno nebo Archiv, z portálů se stáhne.</p>
        {l.source !== "poski" ? (
          <p className="adm-hint">
            Poski REAL: inzerát se zkopíruje do Poski, makléř s ním tam může dál pracovat. Na stejný portál ho pak posílejte jen odsud, nebo jen z
            Poski, aby tam nebyl dvakrát.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="adm-card" id="cast-makler">
        <legend>Makléř</legend>
        {isOwner ? (
          <label className="field-l">
            <span>Kdo inzerát vede</span>
            <select name="broker_id" defaultValue={l.broker_id ?? me.id}>
              {brokers
                .filter((b) => b.active || b.id === l.broker_id)
                .map((b) => (
                  <option key={b.id} value={b.id} disabled={!b.active}>
                    {b.name} · {b.phone}
                    {b.active ? "" : " (vypnutý účet)"}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <p>
            Inzerát vedete vy: <strong>{me.name}</strong>, <span className="tnum">{me.phone}</span>.
          </p>
        )}
        <p className="adm-hint">Jméno, telefon a e-mail se u inzerátu a na portálech berou z profilu makléře.</p>
      </fieldset>

      <div className="adm-savebar adm-savebar-end">
        <span />
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ukládám a odesílám…" : "Uložit a publikovat"}
        </button>
      </div>
    </form>
  );
}
