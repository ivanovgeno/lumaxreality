import type { NextConfig } from "next";

/* Listings live in SQLite and change from the admin at any moment, so pages render per request
   (previous caching model) instead of Cache Components prerendering a stale catalogue. */
const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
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
