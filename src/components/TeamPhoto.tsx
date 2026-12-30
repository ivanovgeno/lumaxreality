import { getContent } from "@/lib/content";

/** The team photo from Administrace → Web, the same frame on the homepage and in O nás; until it is uploaded both show the logo. */
export function TeamPhoto({ first = false }: { first?: boolean }) {
  const photo = getContent("team").url;
  const load = first ? ({ fetchPriority: "high" } as const) : ({ loading: "lazy" } as const);
  return (
    <figure className="team-photo" data-empty={photo ? undefined : "true"}>
      {photo ? (
        <img src={photo} alt="Tým LUMAX Reality" {...load} />
      ) : (
        <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} {...load} />
      )}
      <figcaption>Tým LUMAX Reality</figcaption>
    </figure>
  );
}
