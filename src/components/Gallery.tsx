"use client";

import { useCallback, useEffect, useState } from "react";
import { IconArrow, IconArrowLeft, IconClose } from "./icons";

type Img = { url: string; alt: string | null };

/** 1 fotografie, 2–4 fotografie, 5 a víc fotografií */
const photosWord = (k: number) => (k >= 1 && k <= 4 ? "fotografie" : "fotografií");

export function Gallery({ images, title }: { images: Img[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const n = images.length;
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", key);
    };
  }, [open, go]);

  if (!n) return null;
  const shown = images.slice(0, 5);

  return (
    <>
      <div className="gallery" data-n={Math.min(n, 5)}>
        {shown.map((im, i) => (
          <button key={im.url} type="button" onClick={() => setOpen(i)} aria-label={`Zobrazit fotografii ${i + 1} z ${n}`}>
            <img src={im.url} alt={im.alt ?? title} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} />
            {i === shown.length - 1 && n > shown.length ? <span className="more tnum">+{n - shown.length} {photosWord(n - shown.length)}</span> : null}
          </button>
        ))}
      </div>
      {open !== null ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`Fotografie: ${title}`}>
          <header>
            <span className="tnum">
              {open + 1} / {n}
            </span>
            <button className="icon-btn" type="button" onClick={() => setOpen(null)} aria-label="Zavřít" autoFocus>
              <IconClose />
            </button>
          </header>
          <figure>
            <img src={images[open].url} alt={images[open].alt ?? title} />
          </figure>
          <nav>
            <button className="icon-btn" type="button" onClick={() => go(-1)} aria-label="Předchozí fotografie">
              <IconArrowLeft />
            </button>
            <button className="icon-btn" type="button" onClick={() => go(1)} aria-label="Další fotografie">
              <IconArrow />
            </button>
          </nav>
        </div>
      ) : null}
    </>
  );
}
