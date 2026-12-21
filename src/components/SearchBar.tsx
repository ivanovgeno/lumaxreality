import { CATEGORIES } from "@/lib/codebook";
import { IconHome, IconPin, IconTag, IconWallet } from "./icons";

const PRICES_CZK = [2_000_000, 4_000_000, 6_000_000, 8_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 50_000_000];
const PRICES_EUR = [50_000, 100_000, 150_000, 250_000, 400_000, 600_000, 1_000_000, 2_000_000];
const TOP_CZK = 50_000_000;
const TOP_EUR = 2_000_000;
const eur = (p: number) => (p >= 1_000_000 ? `${(p / 1_000_000).toLocaleString("cs-CZ")} mil. €` : `${p.toLocaleString("cs-CZ")} €`);

export type SearchValues = { offer?: string; category?: string; place?: string; price?: string; dostupnost?: string };

/* One search across both markets. Location values carry the country, so "Egypt" or a Czech town narrows it. */
export function SearchBar({
  czPlaces,
  egPlaces,
  values = {},
  id = "hledat",
  market,
  action = "/nabidka",
}: {
  czPlaces: string[];
  egPlaces: string[];
  values?: SearchValues;
  id?: string;
  /** Limit places and prices to one market (the Egypt page). */
  market?: "CZ" | "EG";
  action?: string;
}) {
  const cz = market !== "EG";
  const eg = market !== "CZ";
  return (
    <form className="search" action={action} method="get" role="search" aria-label="Hledat nemovitost">
      {values.dostupnost ? <input type="hidden" name="dostupnost" value={values.dostupnost} /> : null}
      {/* a country tab keeps its country even when no place is picked */}
      {market ? <input type="hidden" name="country" value={market} /> : null}
      {eg && !cz ? (
        // Egypt is sale only
        <input type="hidden" name="offer" value="sale" />
      ) : (
        <label className="field">
          <IconTag />
          <span className="sr-only">Typ obchodu</span>
          <select name="offer" defaultValue={values.offer ?? "sale"} id={`${id}-offer`}>
            <option value="sale">Koupit</option>
            <option value="rent">Pronájem</option>
          </select>
        </label>
      )}
      <label className="field field-wide">
        <IconHome />
        <span className="sr-only">Typ nemovitosti</span>
        <select name="category" defaultValue={values.category ?? ""} id={`${id}-category`}>
          <option value="">Typ nemovitosti</option>
          {Object.entries(CATEGORIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <IconPin />
        <span className="sr-only">Lokalita</span>
        <select name="place" defaultValue={values.place ?? ""} id={`${id}-place`}>
          <option value="">Lokalita</option>
          {cz ? (
            <optgroup label="Česko">
              <option value="CZ">Celé Česko</option>
              {czPlaces.map((c) => (
                <option key={c} value={`CZ:${c}`}>
                  {c}
                </option>
              ))}
            </optgroup>
          ) : null}
          {eg ? (
            <optgroup label="Egypt">
              <option value="EG">Celý Egypt</option>
              {egPlaces.map((c) => (
                <option key={c} value={`EG:${c}`}>
                  {c}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      <label className="field">
        <IconWallet />
        <span className="sr-only">Cena do</span>
        <select name="price" defaultValue={values.price ?? ""} id={`${id}-price`}>
          <option value="">Cena</option>
          {cz ? (
            <optgroup label="Česko (Kč)">
              {PRICES_CZK.map((p) => (
                <option key={p} value={`CZK:${p}`}>
                  do {(p / 1_000_000).toLocaleString("cs-CZ")} mil. Kč
                </option>
              ))}
              <option value={`CZK:${TOP_CZK}+`}>nad {(TOP_CZK / 1_000_000).toLocaleString("cs-CZ")} mil. Kč</option>
            </optgroup>
          ) : null}
          {eg ? (
            <optgroup label="Egypt (€)">
              {PRICES_EUR.map((p) => (
                <option key={p} value={`EUR:${p}`}>
                  do {eur(p)}
                </option>
              ))}
              <option value={`EUR:${TOP_EUR}+`}>nad {eur(TOP_EUR)}</option>
            </optgroup>
          ) : null}
        </select>
      </label>
      <button className="btn btn-gold" type="submit">
        Hledat
      </button>
    </form>
  );
}
