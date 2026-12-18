import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // the dev badge sits on top of the demo's settings button
  serverExternalPackages: ["mongodb"],
  // this folder is its own project: don't let a lockfile higher up change the root
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [{ source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] }];
  },
};

export default nextConfig;
