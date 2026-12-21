"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTACT, NAV } from "./site";
import { IconClose, IconMenu, IconPhone } from "./icons";

export function Header() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const current = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);

  return (
    <>
      <a className="skip" href="#obsah">
        Přeskočit na obsah
      </a>
      <header className="topbar" data-scrolled={scrolled}>
        <div className="wrap topbar-in">
          <Link href="/" className="brand" aria-label="LUMAX Reality, úvodní stránka">
            <img src="/brand/logo-wordmark.png" alt="LUMAX Reality" width={792} height={272} />
          </Link>
          <nav className="nav" aria-label="Hlavní navigace">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={current(n.href)}>
                {n.label}
              </Link>
            ))}
          </nav>
          <a className="phone tnum" href={CONTACT.phoneHref} aria-label={`Zavolat ${CONTACT.phone}`}>
            <IconPhone />
            <span>{CONTACT.phone}</span>
          </a>
          <button
            className="menu-btn"
            type="button"
            aria-expanded={open}
            aria-controls="menu"
            aria-label={open ? "Zavřít menu" : "Otevřít menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </header>
      <nav id="menu" className="drawer" data-open={open} aria-label="Menu" inert={!open}>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={current(n.href)}>
            {n.label}
          </Link>
        ))}
        <a className="phone tnum" href={CONTACT.phoneHref}>
          <IconPhone />
          {CONTACT.phone}
        </a>
      </nav>
    </>
  );
}
