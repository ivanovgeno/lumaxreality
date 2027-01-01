"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { IconClock, IconClose, IconExternal, IconGlobe, IconHome, IconLogout, IconMail, IconMenu, IconOverview, IconPlug, IconSearch, IconUsers, IconWallet } from "@/components/icons";
import { logout } from "./actions";

export type Section = "prehled" | "inzeraty" | "poptavky" | "vykon" | "makleri" | "web" | "propojeni" | "zaznam" | "ucet";
export type MenuGroup = { title?: string; items: { key: Section; href: string; label: string; count?: number; bad?: boolean }[] };
type Hit = { group: string; title: string; note?: string; href: string };

const ICONS = { prehled: IconOverview, inzeraty: IconHome, poptavky: IconMail, vykon: IconWallet, makleri: IconUsers, web: IconGlobe, propojeni: IconPlug, zaznam: IconClock, ucet: IconUsers };

export function AdminMenu({ active, groups, me }: { active: Section; groups: MenuGroup[]; me: { name: string; role: string; photo: string | null } }) {
  const [open, setOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => search.current?.focus());
      } else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // the page behind the open menu stays where it is (phones only, on a computer the menu never covers anything)
  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 999px)").matches) return;
    document.documentElement.style.overflow = "hidden";
    return () => void (document.documentElement.style.overflow = "");
  }, [open]);

  const close = () => setOpen(false);
  return (
    <header className="adm-nav" data-open={open}>
      <div className="adm-nav-top">
        <Link href="/admin" className="adm-nav-brand" onClick={close}>
          <img src="/brand/logo-lumax.png" alt="LUMAX Reality, přehled administrace" width={1200} height={401} />
        </Link>
        <button
          type="button"
          className="adm-nav-btn"
          aria-label="Hledat"
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => search.current?.focus());
          }}
        >
          <IconSearch />
        </button>
        <button type="button" className="adm-nav-btn" aria-expanded={open} aria-controls="adm-menu" aria-label={open ? "Zavřít menu" : "Otevřít menu"} onClick={() => setOpen(!open)}>
          {open ? <IconClose /> : <IconMenu />}
        </button>
      </div>
      <div className="adm-nav-body" id="adm-menu">
        <Finder input={search} onGo={close} />
        <nav aria-label="Administrace">
          {groups.map((g, i) => (
            <div key={i} className="adm-nav-group">
              {g.title ? <p>{g.title}</p> : null}
              <ul>
                {g.items.map((it) => {
                  const Icon = ICONS[it.key];
                  return (
                    <li key={it.key}>
                      <Link href={it.href} aria-current={active === it.key ? "page" : undefined} onClick={close}>
                        <Icon />
                        {it.label}
                        {it.count ? (
                          <span className="adm-nav-count tnum" data-bad={it.bad ? "true" : undefined}>
                            {it.count}
                            <span className="sr-only">{it.bad ? " s chybou" : " nevyřízených"}</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="adm-nav-foot">
          <Link href="/admin/ucet" className="adm-nav-me" aria-current={active === "ucet" ? "page" : undefined} onClick={close}>
            {me.photo ? <img src={me.photo} alt="" /> : <span aria-hidden="true">{me.name.slice(0, 1)}</span>}
            <span>
              {me.name}
              <small>{me.role} · Můj účet</small>
            </span>
          </Link>
          <Link href="/" target="_blank" className="adm-nav-link">
            <IconExternal /> Zobrazit web
          </Link>
          <form action={logout}>
            <button type="submit" className="adm-nav-link">
              <IconLogout /> Odhlásit
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

/** One search over listings, enquiries, people, texts of the web and settings. */
function Finder({ input, onGo }: { input: React.RefObject<HTMLInputElement | null>; onGo: () => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ q: string; hits: Hit[]; failed?: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const id = useId();
  const term = q.trim();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/admin/hledat?q=${encodeURIComponent(term)}`, { signal: stop.signal });
        if (!r.ok) throw new Error();
        setRes({ q: term, hits: (await r.json()) as Hit[] });
        setAt(0);
      } catch {
        if (!stop.signal.aborted) setRes({ q: term, hits: [], failed: true });
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [term]);

  const shown = term.length >= 2 ? res : null;
  const hits = shown?.hits ?? [];
  const clear = () => {
    setQ("");
    setRes(null);
  };
  return (
    <div
      className="adm-find"
      ref={box}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setRes(null);
      }}
    >
      <IconSearch />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={!!shown}
        aria-controls={id}
        aria-activedescendant={hits.length ? `${id}-${at}` : undefined}
        aria-label="Hledat v administraci"
        placeholder="Hledat"
        value={q}
        autoComplete="off"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (hits.length) setAt((at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
          } else if (e.key === "Enter") box.current?.querySelectorAll<HTMLAnchorElement>("a")[at]?.click();
          else if (e.key === "Escape") clear();
        }}
      />
      <kbd>Ctrl K</kbd>
      {shown ? (
        <div className="adm-find-list" id={id} role="listbox" aria-label="Výsledky">
          {hits.map((h, i) => (
            <div key={`${h.href}${i}`}>
              {h.group !== hits[i - 1]?.group ? <p>{h.group}</p> : null}
              <Link
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === at}
                href={h.href}
                onMouseEnter={() => setAt(i)}
                onClick={() => {
                  clear();
                  onGo();
                }}
              >
                <strong>{h.title}</strong>
                {h.note ? <span>{h.note}</span> : null}
              </Link>
            </div>
          ))}
          {!hits.length ? <p className="adm-find-none">{shown.failed ? "Hledání se nepovedlo. Zkuste to znovu." : `Nic jsme nenašli pro „${shown.q}“.`}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
