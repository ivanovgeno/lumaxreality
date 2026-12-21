"use client";

import { useState } from "react";
import type { ReelSource } from "@/lib/content";
import { IconPlay } from "./icons";

export type ReelItem = { title: string; source: ReelSource };

const NETWORK = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" } as const;

/* Own videos play right here. Instagram, TikTok and YouTube load only after a click,
   because their players set their own cookies. */
function Reel({ r }: { r: ReelItem }) {
  const [on, setOn] = useState(false);
  const s = r.source;
  if (s.kind === "file")
    return (
      <figure className="reel">
        <video src={s.src} controls playsInline preload="metadata" muted={false} />
        {r.title ? <figcaption>{r.title}</figcaption> : null}
      </figure>
    );
  return (
    <figure className="reel">
      {on ? (
        <iframe src={s.embed} title={r.title || `Video na ${NETWORK[s.kind]}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      ) : (
        <button type="button" className="reel-gate" onClick={() => setOn(true)}>
          <span className="reel-play">
            <IconPlay />
          </span>
          <strong>Přehrát z {NETWORK[s.kind] === "Instagram" ? "Instagramu" : NETWORK[s.kind] === "TikTok" ? "TikToku" : "YouTube"}</strong>
          <small>Načte se přehrávač {NETWORK[s.kind]}, který může ukládat vlastní cookies.</small>
        </button>
      )}
      {r.title ? <figcaption>{r.title}</figcaption> : null}
    </figure>
  );
}

export function Reels({ items }: { items: ReelItem[] }) {
  return (
    <div className="reels">
      {items.map((r, i) => (
        <Reel key={i} r={r} />
      ))}
    </div>
  );
}
