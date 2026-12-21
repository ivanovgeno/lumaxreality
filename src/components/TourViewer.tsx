"use client";

import { useState } from "react";
import { IconPlay } from "./icons";

/* The Matterport player is heavy and sets its own cookies, so it loads only when the visitor asks for it. */
export function TourViewer({ embed, poster, title }: { embed: string; poster?: string; title: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className="tour">
      {on ? (
        <iframe src={embed} title={`3D prohlídka: ${title}`} allow="xr-spatial-tracking; fullscreen; gyroscope; accelerometer" allowFullScreen />
      ) : (
        <button type="button" className="tour-start" onClick={() => setOn(true)}>
          {poster ? <img src={poster} alt="" loading="lazy" /> : null}
          <span className="tour-cta">
            <IconPlay /> Spustit 3D prohlídku
          </span>
          <small>Projděte si nemovitost místnost po místnosti</small>
        </button>
      )}
    </div>
  );
}
