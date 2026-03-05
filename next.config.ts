import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  output: 'export', // Creates the 'out' folder for Nginx
  typescript: {
    ignoreBuildErrors: true, // Bypasses the strict type checks
  },
  eslint: {
    ignoreDuringBuilds: true, // Bypasses the linting warnings
  },
  images: {
    unoptimized: true, // Required for 'export' mode in Next.js
  },
};

export default nextConfig;