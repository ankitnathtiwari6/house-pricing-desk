import type { NextConfig } from "next";

// GitHub Pages: `PAGES_BASE=/house-pricing-desk npm run build` makes a static site in out/,
// served from https://<user>.github.io/house-pricing-desk/.
const base = process.env.PAGES_BASE;

const nextConfig: NextConfig = {
  // Static export does not support these yet; the app runs fully in the browser, so it does not need them.
  cacheComponents: !base,
  partialPrefetching: !base,
  ...(base ? { output: "export", basePath: base, trailingSlash: true, images: { unoptimized: true } } : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
