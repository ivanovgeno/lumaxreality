"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { IconMuted, IconPause, IconPlay, IconSound } from "./icons";

/* A film that is part of the page: starts by itself, muted (browsers allow nothing else), and loops.
   autoplay + muted + playsinline stand in the HTML itself, because Safari may refuse a start that comes only
   from a script. If it still refuses (Low Power Mode, a site setting), the first touch, click or key starts it.
   Behind the film a tiny blurred copy of the picture carries its light into the page, so no edge is seen.
   Files in public/video: <name>.mp4, <name>-mobil.mp4 for phones and <name>.webp, the first frame.
   `wide` is for landscape films (16:9 unless `ratio` says otherwise), the default is 9:16. */
export function LoopVideo({ name, label, wide = false, ratio }: { name: string; label: string; wide?: boolean; ratio?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const stopped = useRef(false); // paused by the visitor: do not start again on scroll
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.defaultMuted = true; // React leaves the attribute out when it creates the element in the browser
    v.muted = true;
    let visible = false;

    const start = () => {
      if (visible && !stopped.current && v.paused) v.play().catch(() => {});
    };
    const seen = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) start();
        else v.pause();
        setPlaying(!v.paused); // autoplay may have begun before React listened
      },
      { threshold: 0.05 },
    );
    seen.observe(v);

    const gestures = ["pointerdown", "touchend", "keydown"] as const;
    const onGesture = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest(".steps-film-bar"))) start();
    };
    gestures.forEach((g) => window.addEventListener(g, onGesture, { passive: true }));
    v.addEventListener("canplay", start);
    document.addEventListener("visibilitychange", start);

    const c = glow.current;
    const ctx = c?.getContext("2d");
    const paint = () => {
      if (c && ctx && v.readyState >= 2) ctx.drawImage(v, 0, 0, c.width, c.height);
    };
    v.addEventListener("loadeddata", paint);
    const timer = window.setInterval(() => {
      if (!v.paused) paint();
    }, 80);

    return () => {
      seen.disconnect();
      gestures.forEach((g) => window.removeEventListener(g, onGesture));
      v.removeEventListener("canplay", start);
      v.removeEventListener("loadeddata", paint);
      document.removeEventListener("visibilitychange", start);
      window.clearInterval(timer);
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
    <div className={wide ? "steps-film film-wide" : "steps-film"} style={ratio ? ({ "--ratio": ratio } as CSSProperties) : undefined}>
      <canvas ref={glow} className="steps-film-glow" width={wide ? 64 : 36} height={wide ? 36 : 64} aria-hidden />
      <video
        ref={ref}
        poster={`/video/${name}.webp`}
        aria-label={label}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={`/video/${name}-mobil.mp4`} type="video/mp4" media="(max-width: 700px)" />
        <source src={`/video/${name}.mp4`} type="video/mp4" />
      </video>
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
