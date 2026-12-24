import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Files the PDF route reads from disk, which the build cannot see by itself.
  outputFileTracingIncludes: { "/api/letter/pdf": ["assets/fonts/*", "node_modules/@sparticuz/chromium/bin/**"] },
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
    ];
  },
};

export default config;
