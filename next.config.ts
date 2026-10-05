import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  experimental: {
    // Vercel restores `.next/cache` between deployments. A restored Turbopack
    // cache served a stale compiled `globals.css` (new markup, old styles), so
    // production builds always compile from source. `next dev` keeps its cache.
    turbopackFileSystemCacheForBuild: false,
  },
};

export default withNextIntl(nextConfig);
