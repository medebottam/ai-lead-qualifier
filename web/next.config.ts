import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Stops `next dev` writing its own AGENTS.md; this repo's instructions are in CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The floating dev badge covers part of the form on narrow screens.
  devIndicators: false,
  headers: () => Promise.resolve([{ source: "/(.*)", headers: securityHeaders }]),
};

export default nextConfig;
