"use client";

import { useState, type ReactNode } from "react";

/** A submit button that asks first. Used wherever something is deleted for good. */
export function ConfirmButton({ ask, className, children, label }: { ask: string; className?: string; children: ReactNode; label?: string }) {
  return (
    <button
      type="submit"
      className={className}
      aria-label={label}
      onClick={(e) => {
        if (!window.confirm(ask)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** An address to pass on, with a button that copies it. */
export function CopyLine({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="adm-copy">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className="btn btn-line adm-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {
            /* the address stays selectable */
          }
        }}
      >
        {done ? "Zkopírováno" : "Kopírovat"}
      </button>
    </div>
  );
}

/** A filter that applies itself; without scripts the button does it. */
export function AutoSelect({ name, value, label, children }: { name: string; value?: string; label: string; children: ReactNode }) {
  return (
    <select className="input" name={name} defaultValue={value ?? ""} aria-label={label} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {children}
    </select>
  );
}
