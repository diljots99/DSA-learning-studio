import type { NextConfig } from "next";
import { BASE_PATH } from "./lib/base-path";
import { NEW_ORIGIN } from "./lib/carry";

// The old address. Every page there moves permanently to diljotsingh.com/dsa,
// except /dsa/carry/, which hands progress saved in the browser to the new address
// (lib/carry.ts). DSA_OLD_HOST=dsa.localhost tests this locally.
const OLD_HOST = process.env.DSA_OLD_HOST || "dsa.diljotsingh.com";
const onOldHost = [{ type: "host" as const, value: OLD_HOST.replace(/\./g, "\\.") }];

const nextConfig: NextConfig = {
  // Served at diljotsingh.com/dsa: diljotsingh.com rewrites /dsa/* to this app
  // (a Next.js multi-zone). Plain links use withBase() from lib/base-path.
  basePath: BASE_PATH,
  // Keep the URLs the static site used: /chapters/<slug>/
  trailingSlash: true,
  // Chapter labs are plain scripts that attach listeners once; Strict Mode's
  // double-run of effects in development would attach them twice.
  reactStrictMode: false,
  // Chapter content is read from disk on the server.
  outputFileTracingIncludes: {
    "/chapters/[slug]": ["./content/**/*"],
    "/": ["./content/**/*"],
  },
  poweredByHeader: false,
  async redirects() {
    const moved = (source: string, to: string) => ({
      source,
      has: onOldHost,
      destination: `${NEW_ORIGIN}${BASE_PATH}${to}`,
      permanent: true,
      basePath: false as const,
    });
    return [
      // The old pages: dsa.diljotsingh.com/chapters/x/ → www.diljotsingh.com/dsa/chapters/x/
      moved("/", "/"),
      moved("/:path((?!dsa(?:/|$)).+)", "/:path"),
      // The old host also answers under /dsa; only /dsa/carry/ stays there.
      moved("/dsa", "/"),
      moved("/dsa/:path((?!carry/?$).*)", "/:path"),
    ];
  },
  async headers() {
    return [
      {
        // Not on /carry/, which sets its own headers so diljotsingh.com can frame it.
        source: "/:path((?!carry/?$).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Google sign-in opens a popup that must be able to report back to this page.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
};

export default nextConfig;
