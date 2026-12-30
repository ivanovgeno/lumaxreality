import { CATEGORIES } from "@/lib/codebook";
import type { PlaceCount } from "@/lib/listings";
import { IconHome, IconPin, IconTag } from "./icons";

export type SearchValues = { offer?: string; category?: string; place?: string; dostupnost?: string };

/* One search across both markets. Locations are Czech regions and Egyptian resorts, only those with something on offer. */
export function SearchBar({
  czPlaces,
  egPlaces,
  values = {},
  id = "hledat",
  market,
  action = "/nabidka",
}: {
  czPlaces: PlaceCount[];
  egPlaces: PlaceCount[];
  values?: SearchValues;
  id?: string;
  /** Limit places to one market (the country pages). */
  market?: "CZ" | "EG";
  action?: string;
}) {
  const cz = market !== "EG";
  const eg = market !== "CZ";
  // an older link may search a single town: keep it selectable, so sending the form again does not lose it
  const [pc, ...pn] = (values.place ?? "").split(":");
  const extra = pn.length && !(pc === "EG" ? egPlaces : czPlaces).some((p) => p.name === pn.join(":")) ? pn.join(":") : null;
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
          {extra ? <option value={values.place}>{extra}</option> : null}
          {cz ? (
            <optgroup label="Česká republika">
              <option value="CZ">Celá Česká republika</option>
              {czPlaces.map(({ name }) => (
                <option key={name} value={`CZ:${name}`}>
                  {name}
                </option>
              ))}
            </optgroup>
          ) : null}
          {eg ? (
            <optgroup label="Egypt">
              <option value="EG">Celý Egypt</option>
              {egPlaces.map(({ name }) => (
                <option key={name} value={`EG:${name}`}>
                  {name}
                </option>
              ))}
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
