"use client";

import { useEffect, useRef, useState } from "react";
import { IconMuted, IconPause, IconPlay, IconSound } from "./icons";

const FILE = "/video/jak-prodavame.mp4";
const FILE_SMALL = "/video/jak-prodavame-mobil.mp4";

/* The film about the six selling steps. It starts by itself, muted (browsers allow nothing else), loops,
   and rests while it is off the screen. The file is fetched only when the visitor gets near it. */
export function StepsVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false); // paused by the visitor: do not start again on scroll
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    stopped.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const load = () => {
      if (!v.getAttribute("src")) v.src = window.matchMedia("(max-width: 700px)").matches ? FILE_SMALL : FILE;
    };
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          load();
          near.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) v.pause();
        else if (!stopped.current) {
          load();
          v.play().catch(() => {}); // refused (battery saver): the play button stays
        }
      },
      { threshold: 0.15 },
    );
    near.observe(v);
    seen.observe(v);
    return () => {
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    stopped.current = !v.paused;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  const sound = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) {
      stopped.current = false;
      v.play().catch(() => {});
    }
  };

  return (
    <div className="steps-film">
      <video
        ref={ref}
        poster="/video/jak-prodavame.webp"
        aria-label="Video: Maxmilian Dlabola provází šesti kroky prodeje nemovitosti"
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="steps-film-bar">
        <button type="button" onClick={toggle} aria-label={playing ? "Pozastavit video" : "Přehrát video"}>
          {playing ? <IconPause /> : <IconPlay />}
        </button>
        <button type="button" onClick={sound} aria-label={muted ? "Zapnout zvuk" : "Vypnout zvuk"}>
          {muted ? <IconMuted /> : <IconSound />}
        </button>
      </div>
    </div>
  );
}
