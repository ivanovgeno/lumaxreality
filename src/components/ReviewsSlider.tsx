"use client";

import { useEffect, useRef, useState } from "react";
import { IconArrow, IconArrowLeft, IconStar } from "./icons";

export type ReviewItem = { author: string; text: string; rating: number };

const EVERY = 5000; // ms one position stays still
const AFTER_TOUCH = 12000; // ms of rest after a swipe or an arrow

export function Stars({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value.toLocaleString("cs-CZ")} z 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconStar key={i} data-on={value >= i - 0.25 ? "true" : "false"} />
      ))}
    </span>
  );
}

/** Three reviews next to each other in an endless row. It moves on by itself, and rests under the mouse,
    while someone reads a whole review or works with the keyboard, and for people who asked for less motion.
    The row holds the reviews three times; whenever it stops outside the middle set it jumps back there unseen. */
export function ReviewsSlider({ items }: { items: ReviewItem[] }) {
  const n = items.length;
  const loop = n > 3;
  const list = useRef<HTMLUListElement>(null);
  const go = useRef<(by: number) => void>(() => {});
  const reading = useRef(false);
  const [open, setOpen] = useState<number | null>(null);
  const [long, setLong] = useState<boolean[]>([]);

  useEffect(() => {
    reading.current = open !== null;
  }, [open]);

  // which reviews do not fit and need the button
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () =>
      setLong((was) =>
        [...el.children].slice(0, n).map((li, i) => {
          const q = li.querySelector("blockquote");
          return !q || q.dataset.open === "true" ? !!was[i] : q.scrollHeight > q.clientHeight + 2;
        }),
      );
    const size = new ResizeObserver(measure);
    size.observe(el);
    return () => size.disconnect();
  }, [n]);

  useEffect(() => {
    const el = list.current;
    if (!el || !loop) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let at = n;
    let hover = false;
    let touching = false;
    let seen = false;
    let moving = false;
    let restUntil = 0;
    let settle = 0;
    let width = 0;

    const left = (i: number) => (el.children[i] as HTMLElement).offsetLeft - parseFloat(getComputedStyle(el).paddingLeft);
    const jump = (i: number) => {
      at = i;
      el.scrollTo({ left: left(i), behavior: "instant" });
    };
    const nearest = () => {
      let best = 0;
      for (let i = 1; i < el.children.length; i++) {
        if (Math.abs(left(i) - el.scrollLeft) < Math.abs(left(best) - el.scrollLeft)) best = i;
      }
      return best;
    };
    const onScroll = () => {
      moving = true;
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (touching) return;
        moving = false;
        at = nearest();
        if (at < n || at >= 2 * n) jump(n + (at % n));
      }, 140);
    };
    const move = (by: number) => {
      at = Math.max(0, Math.min(3 * n - 3, at + by));
      el.scrollTo({ left: left(at), behavior: calm.matches ? "instant" : "smooth" });
    };
    go.current = (by) => {
      restUntil = Date.now() + AFTER_TOUCH;
      move(by);
    };

    let last = Date.now();
    const clock = window.setInterval(() => {
      const now = Date.now();
      const busy =
        hover || touching || moving || reading.current || !seen || document.hidden || calm.matches || now < restUntil ||
        !!el.parentElement?.querySelector(":focus-visible");
      if (busy) last = now;
      else if (now - last >= EVERY) {
        last = now;
        move(1);
      }
    }, 250);

    const view = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 });
    view.observe(el);
    const size = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      jump(at);
    });
    size.observe(el);

    const box = el.parentElement!;
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = true;
    };
    const leave = () => (hover = false);
    const down = () => (touching = true);
    const up = () => {
      touching = false;
      restUntil = Date.now() + AFTER_TOUCH;
      if (moving) onScroll();
    };
    box.addEventListener("pointerenter", enter);
    box.addEventListener("pointerleave", leave);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      window.clearInterval(clock);
      window.clearTimeout(settle);
      view.disconnect();
      size.disconnect();
      box.removeEventListener("pointerenter", enter);
      box.removeEventListener("pointerleave", leave);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, [n, loop]);

  const arrow = (by: number) => {
    setOpen(null);
    go.current(by);
  };
  const sets = loop ? [0, 1, 2] : [0];
  return (
    <div className="reviews-slider">
      <ul className="reviews" ref={list}>
        {sets.flatMap((set) =>
          items.map((x, i) => {
            const copy = loop && set !== 1;
            return (
              <li key={`${set}-${i}`} aria-hidden={copy || undefined}>
                <Stars value={x.rating || 5} />
                <blockquote data-open={open === i}>{x.text}</blockquote>
                {long[i] ? (
                  <button type="button" className="reviews-more" tabIndex={copy ? -1 : undefined} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                    {open === i ? "Sbalit" : "Číst celou"}
                  </button>
                ) : null}
                <footer>
                  <strong>{x.author}</strong>
                </footer>
              </li>
            );
          }),
        )}
      </ul>
      {loop ? (
        <>
          <button type="button" className="reviews-arrow" data-dir="prev" aria-label="Předchozí recenze" onClick={() => arrow(-1)}>
            <IconArrowLeft />
          </button>
          <button type="button" className="reviews-arrow" data-dir="next" aria-label="Další recenze" onClick={() => arrow(1)}>
            <IconArrow />
          </button>
        </>
      ) : null}
    </div>
  );
}
