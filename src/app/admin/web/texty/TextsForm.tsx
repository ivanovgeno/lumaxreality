"use client";

import { useActionState, useState } from "react";
import { saveTextsAction, type WebState } from "../../actions";

export type Row = { key: string; id: string; label: string; kind: "line" | "text" | "list" | "photo"; original: string; value: string; max: number };

export function TextsForm({ page, rows }: { page: string; rows: Row[] }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveTextsAction, null);
  return (
    <form action={action} className="adm-card adm-texts">
      <input type="hidden" name="page" value={page} />
      {rows.map((r) => (r.kind === "photo" ? <Photo key={r.key + r.value} r={r} /> : <Text key={r.key + r.value} r={r} />))}
      <div className="adm-stickysave">
        {state ? (
          <p className="form-msg" data-kind={state.error ? "error" : "ok"} role={state.error ? "alert" : "status"}>
            {state.error ?? state.ok}
          </p>
        ) : null}
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ukládám…" : "Uložit stránku"}
        </button>
      </div>
    </form>
  );
}

function Text({ r }: { r: Row }) {
  const [v, setV] = useState(r.value);
  const changed = v.trim() !== r.original;
  const lines = r.kind === "list" ? Math.max(4, v.split("\n").length + 1) : Math.min(10, Math.max(3, Math.ceil(v.length / 80) + 1));
  return (
    <div className="field-l" id={r.id}>
      <div className="adm-label">
        <label htmlFor={`${r.id}-i`}>{r.label}</label>
        {r.kind === "list" ? <small>každý bod na nový řádek</small> : null}
        {changed ? (
          <button type="button" className="adm-x" onClick={() => setV(r.original)}>
            Vrátit původní
          </button>
        ) : null}
      </div>
      {r.kind === "line" ? (
        <input id={`${r.id}-i`} name={r.key} value={v} maxLength={r.max} onChange={(e) => setV(e.target.value)} />
      ) : (
        <textarea id={`${r.id}-i`} name={r.key} value={v} maxLength={r.max} rows={lines} onChange={(e) => setV(e.target.value)} />
      )}
    </div>
  );
}

function Photo({ r }: { r: Row }) {
  const [picked, setPicked] = useState("");
  return (
    <div className="field-l adm-textphoto" id={r.id}>
      <img src={r.value} alt="" loading="lazy" />
      <div>
        <label htmlFor={`${r.id}-i`}>{r.label}</label>
        <input
          id={`${r.id}-i`}
          type="file"
          name={`photo:${r.key}`}
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPicked(f ? f.name : "");
          }}
        />
        <small className="adm-hint">{picked ? "Nová fotka se na webu ukáže po uložení." : "Nahrajte fotku na šířku, aspoň 2000 bodů širokou."}</small>
        {r.value !== r.original ? (
          <label className="adm-check">
            <input type="checkbox" name={`reset:${r.key}`} /> Vrátit původní fotku
          </label>
        ) : null}
      </div>
    </div>
  );
}
