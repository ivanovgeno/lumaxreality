import { getContent } from "@/lib/content";

/** The team photo from Administrace → Web on the homepage; until it is uploaded the frame shows the logo. O nás has the same photo in its hero. */
export function TeamPhoto() {
  const photo = getContent("team").url;
  return (
    <figure className="team-photo" data-empty={photo ? undefined : "true"}>
      {photo ? (
        <img src={photo} alt="Tým LUMAX Reality" loading="lazy" />
      ) : (
        <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} loading="lazy" />
      )}
      <figcaption>Tým LUMAX Reality</figcaption>
    </figure>
  );
}
