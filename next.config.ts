import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Files the PDF route reads from disk, which the build cannot see by itself.
  outputFileTracingIncludes: { "/api/*/pdf": ["assets/fonts/*", "node_modules/@sparticuz/chromium/bin/**"] },
  // Addresses from earlier versions.
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: false },
      { source: "/language", destination: "/", permanent: false },
      { source: "/paper", destination: "/understand", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/manifest.json", destination: "/manifest.webmanifest" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=()" },
        ],
      },
      // A changed worker must reach phones at once.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default config;
