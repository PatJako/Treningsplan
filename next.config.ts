import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["*.e2b.app"],
  experimental: { optimizePackageImports: ["@phosphor-icons/react"], browserDebugInfoInTerminal: true },
};

export default nextConfig;
