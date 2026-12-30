"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV } from "./site";
import { IconClose, IconMenu, IconPhone } from "./icons";

export function Header({ phone, phoneHref }: { phone: string; phoneHref: string }) {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // the logo and the menu always land at the very top, also when the page is already open
  const toTop = useRef(false);
  const jump = () => window.scrollTo({ top: 0, behavior: "instant" });
  const go = (href: string) => () => {
    setOpen(false);
    if (path === href) jump();
    else toTop.current = true;
  };
  useEffect(() => {
    if (!toTop.current) return;
    toTop.current = false;
    jump();
    // once more after the router's own scrolling and the first paint of the new page
    const id = requestAnimationFrame(jump);
    return () => cancelAnimationFrame(id);
  }, [path]);

  // back/forward closes the menu too
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setOpen(false);
  }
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
          <Link href="/" className="brand" onClick={go("/")} aria-label="LUMAX Reality, úvodní stránka">
            <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} />
          </Link>
          <nav className="nav" aria-label="Hlavní navigace">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={go(n.href)} aria-current={current(n.href)}>
                {n.label}
              </Link>
            ))}
          </nav>
          <a className="phone tnum" href={phoneHref} aria-label={`Zavolat ${phone}`}>
            <IconPhone />
            <span>{phone}</span>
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
          <Link key={n.href} href={n.href} onClick={go(n.href)} aria-current={current(n.href)}>
            {n.label}
          </Link>
        ))}
        <a className="phone tnum" href={phoneHref}>
          <IconPhone />
          {phone}
        </a>
      </nav>
    </>
  );
}
