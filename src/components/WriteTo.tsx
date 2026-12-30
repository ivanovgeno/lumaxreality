"use client";

import { useRef } from "react";
import { LeadForm } from "./LeadForm";
import { IconClose, IconMail } from "./icons";

/** A button that opens an enquiry window for one person; the message goes straight to them. */
export function WriteTo({ to, name, title, label = "Napsat zprávu", className = "btn btn-line" }: { to?: string; name: string; title?: string; label?: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()} aria-label={`${label}: ${name}`}>
        <IconMail /> {label}
      </button>
      <dialog ref={ref} className="write-to" aria-label={`Zpráva: ${name}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="write-to-in">
          <button type="button" className="write-to-x" onClick={() => ref.current?.close()} aria-label="Zavřít okno">
            <IconClose />
          </button>
          <h3>{name}</h3>
          {title ? <p className="write-to-role">{title}</p> : null}
          <LeadForm kind="contact" to={to} submitLabel="Odeslat zprávu" />
        </div>
      </dialog>
    </>
  );
}
