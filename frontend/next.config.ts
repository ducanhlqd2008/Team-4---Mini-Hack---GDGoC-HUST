import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: Firebase Hosting serves frontend/out. The API is reached at /api (rewritten to Cloud Run).
  output: "export",
  // cacheComponents / partialPrefetching are not supported with output: "export"; the page is client-only.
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
