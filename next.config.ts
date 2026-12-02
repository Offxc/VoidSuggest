import type { NextConfig } from "next";

// The folder the app lives in comes from SITE_URL (https://example.com/suggestions -> "/suggestions"),
// so there is one setting to change. It is fixed at build time: rebuild after changing it.
function basePathFrom(siteUrl: string | undefined): string {
  try {
    return new URL(siteUrl ?? "").pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}
const basePath = basePathFrom(process.env.SITE_URL);

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Minimal, self-contained server bundle for the Docker image.
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  // The CSP and per-request headers live in src/proxy.ts. These apply to every
  // response, including static files, which the proxy skips.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
