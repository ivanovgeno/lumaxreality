"use client";

import { useEffect, useState } from "react";
import { IconArrowUp } from "./icons";

/** Round button in the corner that appears after scrolling down a screen and a half. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 1.5);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const up = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <button type="button" className="to-top" data-show={show} onClick={up} aria-label="Zpět nahoru" tabIndex={show ? 0 : -1} aria-hidden={!show}>
      <IconArrowUp />
    </button>
  );
}
