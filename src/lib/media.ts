/* Video and 3D tour links: recognise what the broker pasted and turn it into something we can embed.
   Shared by the admin (validation, preview) and the public detail page. */

export type VideoSource =
  | { kind: "youtube"; id: string; embed: string; watch: string }
  | { kind: "vimeo"; id: string; embed: string; watch: string }
  | { kind: "drive"; id: string; embed: string; watch: string }
  | { kind: "file"; src: string }
  | { kind: "link"; href: string };

export function youtubeId(url: string): string | null {
  const m =
    url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i) ??
    url.match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}

export function vimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d{6,})/i);
  return m ? m[1] : null;
}

/** Google Drive file; it plays for visitors only when it is shared with anyone who has the link. */
export function driveId(url: string): string | null {
  const m = url.match(/drive\.google\.com\/(?:file\/d\/|(?:open|uc)\?(?:.*&)?id=)([\w-]{20,})/i);
  return m ? m[1] : null;
}

export function videoSource(url: string | null | undefined): VideoSource | null {
  if (!url) return null;
  if (url.startsWith("/media/")) return { kind: "file", src: url };
  const yt = youtubeId(url);
  if (yt)
    return {
      kind: "youtube",
      id: yt,
      embed: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1`,
      watch: `https://www.youtube.com/watch?v=${yt}`,
    };
  const vm = vimeoId(url);
  if (vm) return { kind: "vimeo", id: vm, embed: `https://player.vimeo.com/video/${vm}?dnt=1`, watch: `https://vimeo.com/${vm}` };
  const gd = driveId(url);
  if (gd) return { kind: "drive", id: gd, embed: `https://drive.google.com/file/d/${gd}/preview`, watch: `https://drive.google.com/file/d/${gd}/view` };
  return { kind: "link", href: url };
}

/** The player set to start by itself, muted and in a loop. Google Drive ignores any such setting. */
export function autoplayEmbed(v: VideoSource): string | undefined {
  if (v.kind === "youtube") return `${v.embed}&autoplay=1&mute=1&playsinline=1&loop=1&playlist=${v.id}`;
  if (v.kind === "vimeo") return `${v.embed}&autoplay=1&muted=1&playsinline=1&loop=1`;
  return undefined;
}

/** Matterport model id from a share link, an embed link or the bare id (11 characters). */
export function matterportId(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.trim();
  const m = s.match(/matterport\.com\/(?:show\/?\?(?:.*&)?m=|models\/|discover\/space\/)([A-Za-z0-9]{11})/i) ?? s.match(/^([A-Za-z0-9]{11})$/);
  return m ? m[1] : null;
}

export const matterportUrl = (id: string) => `https://my.matterport.com/show/?m=${id}`;
export const matterportEmbed = (id: string) => `https://my.matterport.com/show/?m=${id}&play=1&qs=1&brand=0&help=0`;

export const isPdf = (url: string) => /\.pdf$/i.test(url);
export const VIDEO_EXT = [".mp4", ".webm", ".mov"] as const;
