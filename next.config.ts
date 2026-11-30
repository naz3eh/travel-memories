import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/@:username/vs/@:other",
        destination: "/compare/:username/:other",
      },
      {
        source: "/@:username/memory/:serial",
        destination: "/u/:username/memory/:serial",
      },
      {
        source: "/@:username",
        destination: "/u/:username",
      },
    ];
  },
};

export default nextConfig;
