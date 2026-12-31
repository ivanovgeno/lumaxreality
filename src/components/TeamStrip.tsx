"use client";

import { useEffect, useRef } from "react";

const SPEED = 24; // px per second
const SRC = "/photos/tym-lumax-pas.webp";

/** Phones and tablets: the whole team in one endless row. It glides by itself, follows the finger and a tap stops it.
    The picture is exactly eight portraits wide, so its end joins its beginning. */
export function TeamStrip({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const row = track.current;
    if (!el || !row) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let x: number | null = null; // how far the row has moved
    let push = 0; // px per ms left over from a swipe
    let stopped = false;
    let held = false;
    let moved = 0;
    let lastX = 0;
    let lastT = 0;
    let frame = 0;
    let before = 0;

    const step = (t: number) => {
      const dt = Math.min(50, before ? t - before : 0);
      before = t;
      const one = row.scrollWidth / 2;
      if (one > 0) {
        // the first view has the two directors, the middle of the picture, in its centre
        if (x === null) x = one / 2 - el.clientWidth / 2;
        if (!held) {
          x += push * dt;
          push *= Math.pow(0.995, dt);
          if (Math.abs(push) < 0.02) push = 0;
          if (!stopped && !calm.matches && !push) x += (SPEED * dt) / 1000;
        }
        x = ((x % one) + one) % one;
        row.style.transform = `translate3d(${-x}px, 0, 0)`;
      }
      frame = requestAnimationFrame(step);
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      before = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(step);
    });
    seen.observe(el);

    const down = (e: PointerEvent) => {
      held = true;
      push = moved = 0;
      lastX = e.clientX;
      lastT = e.timeStamp;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!held || x === null) return;
      const d = lastX - e.clientX;
      x += d;
      moved += Math.abs(d);
      push = Math.max(-2, Math.min(2, d / Math.max(1, e.timeStamp - lastT)));
      lastX = e.clientX;
      lastT = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      held = false;
      if (e.timeStamp - lastT > 80) push = 0;
      if (e.type === "pointerup" && moved < 6) stopped = !stopped;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up); // the page is being scrolled
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <div className="team-strip" ref={box}>
      <div ref={track}>
        <img src={SRC} width={2510} height={968} alt={alt} loading="lazy" draggable={false} />
        <img src={SRC} width={2510} height={968} alt="" loading="lazy" draggable={false} />
      </div>
    </div>
  );
}
