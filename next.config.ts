import type { NextConfig } from "next";

/* Listings live in SQLite and change from the admin at any moment, so pages render per request
   (previous caching model) instead of Cache Components prerendering a stale catalogue. */
const dev = process.env.NODE_ENV === "development";

/* What a page may load. Inline scripts stay allowed: Next.js puts the page data there and a nonce would need every page
   to pass through the proxy. The advertising addresses are used only after consent (src/lib/track.ts). */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://*.googletagmanager.com https://*.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://connect.facebook.net https://analytics.tiktok.com https://c.seznam.cz https://*.imedia.cz`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""} https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.google.com https://*.google.cz https://*.doubleclick.net https://*.googleadservices.com https://*.facebook.com https://connect.facebook.net https://*.tiktok.com https://*.tiktokw.us https://*.seznam.cz https://*.imedia.cz`,
  "frame-src 'self' https://www.openstreetmap.org https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com https://my.matterport.com https://*.googletagmanager.com https://*.doubleclick.net https://www.facebook.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://www.facebook.com",
  "frame-ancestors 'self'",
].join("; ");

const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000" }, // without subdomains: we do not know what else runs there
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: security }];
  },
  async redirects() {
    return [{ source: "/kontakt", destination: "/o-nas#kontakt", permanent: true }];
  },
  experimental: {
    // photos and floor plans are posted with the listing form
    serverActions: { bodySizeLimit: "60mb" },
    // proxy buffers request bodies; keep it above the form limit so uploads are never cut short
    proxyClientMaxBodySize: "70mb",
  },
};

export default nextConfig;
