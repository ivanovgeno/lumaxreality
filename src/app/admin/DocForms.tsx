"use client";

import { useActionState, useState } from "react";
import { uploadDocsAction, type DocState } from "./doc-actions";

type Kinds = Record<string, string>;

export function DocUploadForm({ listingId, kinds, accept }: { listingId: number; kinds: Kinds; accept: string }) {
  const [state, action, pending] = useActionState<DocState, FormData>(uploadDocsAction, null);
  const [count, setCount] = useState(0);
  return (
    <form action={action} className="adm-mini form" key={state?.n ?? 0}>
      <input type="hidden" name="listing_id" value={listingId} />
      <label className="field-l">
        <span>Druh</span>
        <select name="kind" defaultValue="brokerage">
          {Object.entries(kinds).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="adm-drop">
        <input name="files" type="file" multiple accept={accept} required onChange={(e) => setCount(e.target.files?.length ?? 0)} />
        <span>{count ? `Vybráno: ${count} ${count === 1 ? "soubor" : count < 5 ? "soubory" : "souborů"}` : "Vyberte nebo přetáhněte soubory"}</span>
        <small>PDF, foto, Word, Excel · do 25 MB</small>
      </label>
      {count <= 1 ? (
        <label className="field-l">
          <span>Název (nepovinné)</span>
          <input name="title" autoComplete="off" placeholder="Jinak se použije název souboru" />
        </label>
      ) : null}
      {state?.error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : state?.ok ? (
        <p className="form-msg" data-kind="ok" role="status">
          {state.ok}
        </p>
      ) : null}
      <button className="btn btn-line" type="submit" disabled={pending}>
        {pending ? "Nahrávám…" : "Nahrát"}
      </button>
    </form>
  );
}
