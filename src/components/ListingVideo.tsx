"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { IconMuted, IconPause, IconPlay, IconSound } from "./icons";

type Props = {
  /** An uploaded file, or the player of YouTube, Vimeo or Google Drive. */
  file?: string;
  embed?: string;
  /** The same player set to start by itself, muted. Google Drive has none: its player does not allow it. */
  autoEmbed?: string;
  shape: "landscape" | "portrait";
  poster?: string;
  title: string;
};

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HIDE_AFTER = 2500;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** iPhones know full screen only for the video itself. */
type PhoneVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitDisplayingFullscreen?: boolean };

/** The film of a listing. It starts muted (browsers allow nothing else) once it is on the screen. */
export function ListingVideo({ file, embed, autoEmbed, shape, poster, title }: Props) {
  return (
    <div className="media-stage" data-shape={shape}>
      {poster ? <img className="media-glow" src={poster} alt="" aria-hidden="true" loading="lazy" /> : null}
      {file ? <FileFilm {...{ file, shape, poster, title }} /> : embed ? <EmbedFilm {...{ embed, autoEmbed, shape, poster, title }} /> : null}
    </div>
  );
}

/** Our own controls: they leave the picture after a moment, a tap or a click brings them back or sends them away. */
function FileFilm({ file, shape, poster, title }: { file: string } & Pick<Props, "shape" | "poster" | "title">) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<PhoneVideo>(null);
  const timer = useRef(0);
  const clicked = useRef(0);
  const [open, setOpen] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [now, setNow] = useState(0);
  const [length, setLength] = useState(0);

  /** Shows the controls; while the film runs they go again by themselves. */
  const show = () => {
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (ref.current && !ref.current.paused) setOpen(false);
    }, HIDE_AFTER);
  };

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let visible = false;
    let ours = false; // this pause came from scrolling away
    let stopped = calm(); // paused by the visitor, or motion is not wanted: do not start by itself
    if (!stopped) {
      v.defaultMuted = true; // React leaves the attribute out when it creates the element in the browser
      v.muted = true;
    }
    const start = () => {
      if (visible && !stopped && v.paused) v.play().catch(() => {});
    };
    const seen = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) start();
        else if (!v.paused && !document.fullscreenElement?.contains(v) && !v.webkitDisplayingFullscreen) {
          ours = true;
          v.pause();
        }
      },
      { threshold: 0.25 },
    );
    seen.observe(v);
    const onPause = () => {
      if (!ours && !v.ended && !document.hidden) stopped = true;
      ours = false;
      setPlaying(false);
      window.clearTimeout(timer.current);
      setOpen(true);
    };
    const onPlay = () => {
      stopped = false;
      setPlaying(true);
      setMuted(v.muted);
      show();
    };
    const onVolume = () => setMuted(v.muted);
    const onTime = () => setNow(v.currentTime);
    const onLength = () => setLength(Number.isFinite(v.duration) ? v.duration : 0);
    onLength(); // the file may have been read before React listened
    v.addEventListener("pause", onPause);
    v.addEventListener("play", onPlay);
    v.addEventListener("volumechange", onVolume);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("durationchange", onLength);
    v.addEventListener("canplay", start);
    document.addEventListener("visibilitychange", start);
    // Low Power Mode on an iPhone refuses even a muted start: the first touch elsewhere on the page then does it
    const onTouch = (e: Event) => {
      if (!(e.target instanceof Node && box.current?.contains(e.target))) start();
    };
    window.addEventListener("touchend", onTouch, { passive: true });
    return () => {
      seen.disconnect();
      window.clearTimeout(timer.current);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("volumechange", onVolume);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("durationchange", onLength);
      v.removeEventListener("canplay", start);
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("touchend", onTouch);
    };
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  const sound = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.paused) v.play().catch(() => {});
    show();
  };
  const withSound = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0; // with sound from the first word
    v.muted = false;
    v.play().catch(() => {});
    show();
  };
  const full = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (box.current?.requestFullscreen) box.current.requestFullscreen().catch(() => {});
    else ref.current?.webkitEnterFullscreen?.();
    show();
  };
  const onPicture = (e: MouseEvent) => {
    clicked.current = e.timeStamp;
    if (open) {
      window.clearTimeout(timer.current);
      setOpen(false);
    } else show();
  };

  return (
    <div
      className="media-frame media-film"
      data-shape={shape}
      data-open={open}
      ref={box}
      onPointerMove={(e) => {
        // the hand always moves a little after a click that has just sent the controls away
        if (e.pointerType === "mouse" && e.timeStamp - clicked.current > 700) show();
      }}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) show();
      }}
    >
      <video ref={ref} src={file} playsInline loop preload="metadata" poster={poster} aria-label={`Video: ${title}`} onClick={onPicture} />
      {muted && playing ? (
        <button type="button" className="media-sound" onClick={withSound}>
          <IconMuted /> Zapnout zvuk
        </button>
      ) : null}
      {!playing ? (
        <button type="button" className="media-play" onClick={toggle} aria-label="Přehrát video">
          <IconPlay />
        </button>
      ) : null}
      <div className="media-bar">
        <button type="button" onClick={toggle} aria-label={playing ? "Pozastavit video" : "Přehrát video"}>
          {playing ? <IconPause /> : <IconPlay />}
        </button>
        <span className="tnum">{clock(now)}</span>
        <input
          type="range"
          min={0}
          max={length || 1}
          step={0.1}
          value={Math.min(now, length || 1)}
          aria-label="Pozice ve videu"
          aria-valuetext={`${clock(now)} z ${clock(length)}`}
          style={{ "--done": `${length ? (now / length) * 100 : 0}%` } as CSSProperties}
          onChange={(e) => {
            const v = ref.current;
            if (v) v.currentTime = Number(e.target.value);
            setNow(Number(e.target.value));
            show();
          }}
        />
        <span className="tnum">{clock(length)}</span>
        <button type="button" onClick={sound} aria-label={muted ? "Zapnout zvuk" : "Vypnout zvuk"}>
          {muted ? <IconMuted /> : <IconSound />}
        </button>
        <button type="button" onClick={full} aria-label="Celá obrazovka">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function EmbedFilm({ embed, autoEmbed, shape, poster, title }: { embed: string } & Omit<Props, "file" | "embed">) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState(autoEmbed ? null : embed);

  useEffect(() => {
    const el = ref.current;
    if (!el || !autoEmbed) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setSrc(calm() ? embed : autoEmbed);
        seen.disconnect();
      },
      { threshold: 0.25 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, [embed, autoEmbed]);

  return (
    <div className="media-frame" data-shape={shape} ref={ref}>
      {src ? (
        <iframe
          src={src}
          title={`Video: ${title}`}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : poster ? (
        <img className="media-wait" src={poster} alt="" loading="lazy" />
      ) : null}
    </div>
  );
}
