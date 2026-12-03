import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  serverExternalPackages: ["chartjs-node-canvas"],
  experimental: {
    cpus: 2,
    workerThreads: false,
  },
};

export default nextConfig;
