import type { Metadata } from "next";
import { seoOf } from "./texts";

/* Titles, descriptions and share previews in one place. Next merges metadata shallowly, so a page that sets openGraph
   has to set all of it; pageMeta does that. */

/** Public address of this copy of the website. The Render test copy does not know its own, Render tells it. */
export const siteUrl = () =>
  (process.env.PUBLIC_SITE_URL || (process.env.SITE_NOINDEX === "1" && process.env.RENDER_EXTERNAL_URL) || "https://www.lumaxreality.cz").replace(/\/$/, "");

export const DEFAULT_TITLE = "Realitní kancelář LUMAX Reality | Česko a Egypt";

/** One line, cut at the end of a word. */
export function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const c = t.slice(0, n);
  return `${c.slice(0, c.lastIndexOf(" ")).replace(/[\s,;:.–-]+$/, "")}…`;
}

/** Raise it after a change of the preview design: Facebook and WhatsApp keep a picture as long as its address stays the same. */
const DESIGN = 1;

type Page = {
  path: string;
  title: string;
  description: string;
  /** key of the picture drawn by /nahled/[...key] */
  preview?: string;
  /** changes whenever the content of the picture does */
  version?: string;
  alt?: string;
  /** the title goes out without "| LUMAX Reality" */
  absolute?: boolean;
  index?: boolean;
};

export function pageMeta({ path, preview = "web", alt, absolute, index = true, ...p }: Page): Metadata {
  const own = seoOf(path); // what the office has changed in Administrace → Web
  const title = own.title ?? p.title;
  const description = own.description ?? p.description;
  const version = [p.version, own.mark].filter(Boolean).join("-");
  const image = { url: `/nahled/${preview}?v=${DESIGN}${version ? `-${version}` : ""}`, width: 1200, height: 630, type: "image/jpeg", alt: alt ?? title };
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "cs_CZ", siteName: "LUMAX Reality", url: path, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

export const jsonLdHtml = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
