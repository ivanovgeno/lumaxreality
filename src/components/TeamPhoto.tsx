import { getContent } from "@/lib/content";

const ALT =
  "Tým LUMAX Reality: František Divíšek, Kristýna Škodová, Vojtěch Krátký, Maxmilian Dlabola, Daniel Krč, Lucie Fapšo, Ludmila Krčová a Geno Ivanov";

/** The team on the homepage: the group picture on the black of the page, without a frame (phones get two rows of four).
    A photo uploaded in Administrace → Web takes its place; O nás shows only that uploaded one. */
export function TeamPhoto() {
  const photo = getContent("team").url;
  if (!photo)
    return (
      <picture className="team-wall">
        <source media="(max-width: 760px)" srcSet="/photos/tym-lumax-mobil.webp" width={1179} height={1596} />
        <img
          src="/photos/tym-lumax.webp"
          srcSet="/photos/tym-lumax-1400.webp 1400w, /photos/tym-lumax.webp 2576w"
          sizes="100vw"
          width={2576}
          height={1104}
          alt={ALT}
          loading="lazy"
        />
      </picture>
    );
  return (
    <figure className="team-photo">
      <img src={photo} alt="Tým LUMAX Reality" loading="lazy" />
      <figcaption>Tým LUMAX Reality</figcaption>
    </figure>
  );
}
