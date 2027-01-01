import { getContent } from "@/lib/content";
import { TeamStrip } from "./TeamStrip";

const ALT =
  "Tým LUMAX Reality: František Divíšek, Kristýna Škodová, Vojtěch Krátký, Maxmilian Dlabola, Daniel Krč, Lucie Fapšo, Ludmila Krčová a Geno Ivanov";

/** The team on the homepage, in one row from edge to edge of the window: a still panorama on computers,
    a gliding row on phones and tablets. A photo uploaded in Administrace → Tým a účty takes its place; O nás shows only that uploaded one. */
export function TeamPhoto() {
  const photo = getContent("team").url;
  if (!photo)
    return (
      <div className="team-wall">
        <img
          className="team-pano"
          src="/photos/tym-lumax.webp"
          srcSet="/photos/tym-lumax-1400.webp 1400w, /photos/tym-lumax.webp 2510w"
          sizes="100vw"
          width={2510}
          height={1050}
          alt={ALT}
          loading="lazy"
        />
        <TeamStrip alt={ALT} />
      </div>
    );
  return (
    <div className="wrap">
      <figure className="team-photo">
        <img src={photo} alt="Tým LUMAX Reality" loading="lazy" />
        <figcaption>Tým LUMAX Reality</figcaption>
      </figure>
    </div>
  );
}
