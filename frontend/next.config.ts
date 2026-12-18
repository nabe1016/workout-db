import type { NextConfig } from "next";

// /api/v1/* is handled by src/app/api/v1/[...path]/route.ts (server-side proxy).
// API_ORIGIN and API_TOKEN are read there — never exposed to the browser.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
