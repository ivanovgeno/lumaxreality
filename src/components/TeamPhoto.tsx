import { getContent } from "@/lib/content";

/**
 * The team photo from Administrace → Web, the same frame on the homepage and in O nás.
 * Until it is uploaded the frame shows the page's own stand-in picture, or the logo when there is none.
 */
export function TeamPhoto({ first = false, standIn }: { first?: boolean; standIn?: { src: string; alt: string } }) {
  const team = getContent("team").url;
  const photo = team ? { src: team, alt: "Tým LUMAX Reality" } : standIn;
  const load = first ? ({ fetchPriority: "high" } as const) : ({ loading: "lazy" } as const);
  return (
    <figure className="team-photo" data-empty={photo ? undefined : "true"}>
      {photo ? (
        <img src={photo.src} alt={photo.alt} {...load} />
      ) : (
        <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} {...load} />
      )}
      {team ? <figcaption>Tým LUMAX Reality</figcaption> : null}
    </figure>
  );
}
