"use client";

import { useEffect, useRef, useState } from "react";
import { IconMuted } from "./icons";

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

/** The film of a listing. It starts muted (browsers allow nothing else) once it is on the screen. */
export function ListingVideo({ file, embed, autoEmbed, shape, poster, title }: Props) {
  return (
    <div className="media-stage" data-shape={shape}>
      {poster ? <img className="media-glow" src={poster} alt="" aria-hidden="true" loading="lazy" /> : null}
      {file ? <FileFilm {...{ file, shape, poster, title }} /> : embed ? <EmbedFilm {...{ embed, autoEmbed, shape, poster, title }} /> : null}
    </div>
  );
}

function FileFilm({ file, shape, poster, title }: { file: string } & Pick<Props, "shape" | "poster" | "title">) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false); // the button appears once the film runs without sound

  useEffect(() => {
    const v = ref.current;
    if (!v || calm()) return;
    v.defaultMuted = true; // React leaves the attribute out when it creates the element in the browser
    v.muted = true;
    let visible = false;
    let ours = false; // this pause came from scrolling away
    let stopped = false; // paused by the visitor: do not start again

    const start = () => {
      if (visible && !stopped && v.paused) v.play().catch(() => {});
    };
    const seen = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) start();
        else if (!v.paused && document.fullscreenElement !== v) {
          ours = true;
          v.pause();
        }
      },
      { threshold: 0.25 },
    );
    seen.observe(v);
    const onPause = () => {
      if (!ours && !v.seeking && !v.ended && !document.hidden) stopped = true;
      ours = false;
    };
    const onPlay = () => {
      stopped = false;
      setMuted(v.muted);
    };
    const onVolume = () => setMuted(v.muted);
    v.addEventListener("pause", onPause);
    v.addEventListener("play", onPlay);
    v.addEventListener("volumechange", onVolume);
    v.addEventListener("canplay", start);
    document.addEventListener("visibilitychange", start);
    // Low Power Mode on an iPhone refuses even a muted start: the first touch elsewhere on the page then does it
    const onTouch = (e: Event) => {
      if (e.target !== v) start();
    };
    window.addEventListener("touchend", onTouch, { passive: true });
    return () => {
      seen.disconnect();
      v.removeEventListener("pause", onPause);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("volumechange", onVolume);
      v.removeEventListener("canplay", start);
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("touchend", onTouch);
    };
  }, []);

  const sound = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0; // with sound from the first word
    v.muted = false;
    v.play().catch(() => {});
  };

  return (
    <div className="media-frame" data-shape={shape}>
      <video ref={ref} src={file} controls playsInline loop preload="metadata" poster={poster} aria-label={`Video: ${title}`} />
      {muted ? (
        <button type="button" className="media-sound" onClick={sound}>
          <IconMuted /> Zapnout zvuk
        </button>
      ) : null}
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
