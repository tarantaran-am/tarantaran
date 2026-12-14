import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";
import createMDX from "@next/mdx";
import { isProductionDeployment } from "./src/shared/config/deployment";
import { BACKDROP_QUALITY, DEFAULT_QUALITY } from "./src/shared/config/images";

const isDevServer = process.env.NODE_ENV === "development";

// Names the build for the service worker (see src/shared/config/offline.ts). On Vercel the commit;
// elsewhere the build time, so every local build counts as a new release too.
const appVersion = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? Date.now().toString(36);

const csp = [
  "default-src 'self'",
  // Cloudflare Turnstile guards the "email me a sign-in link" form: its script and its iframe.
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDevServer ? " 'unsafe-eval'" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  // The HEIC decoder for iPhone photos runs in a worker it creates from a blob: URL.
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  // Photos are uploaded from the browser straight to Supabase Storage by a signed URL.
  `connect-src 'self' https://*.sentry.io https://*.supabase.co${isDevServer ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const withMDX = createMDX({
  options: { remarkPlugins: ["remark-frontmatter"] },
});

const nextConfig: NextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  reactCompiler: true,
  typedRoutes: true,
  env: { NEXT_PUBLIC_APP_VERSION: appVersion },
  experimental: {
    globalNotFound: true,
    // A navigation or Server Action that fails for lack of network waits and retries once it is back,
    // instead of throwing; useOffline() from next/offline tells the UI.
    useOffline: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: isProductionDeployment
          ? securityHeaders
          : [...securityHeaders, { key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        // The browser must see a new worker as soon as it is deployed, not after a CDN's cache expires.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
  images: {
    // AVIF where the browser supports it (about a fifth lighter than WebP), WebP otherwise.
    formats: ["image/avif", "image/webp"],
    qualities: [BACKDROP_QUALITY, DEFAULT_QUALITY],
    // Every distinct width is one more billed transformation on Vercel and one more download of the
    // original from Supabase Storage, so the lists are short. 1200 fits iPhones (390px at 3x), most
    // of the visitors; 384 fits 120px thumbnails at 3x.
    deviceSizes: [640, 1200, 1920],
    imageSizes: [128, 384],
    // A photo never changes at its address (a new upload gets a new name), so optimized copies can
    // be kept for a year instead of being re-made.
    minimumCacheTTL: 60 * 60 * 24 * 365,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

const withNextIntl = createNextIntlPlugin();

export default withSentryConfig(withNextIntl(withMDX(nextConfig)), {
  org: "tarantaran",
  project: "tarantaran",
  silent: !process.env.CI,
  tunnelRoute: "/api/pulse",
  widenClientFileUpload: true,
});
