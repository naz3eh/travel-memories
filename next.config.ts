import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    return [{
      source: "/assets/palettes/v1/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      // Bump the directory version whenever these pre-compressed assets change.
      source: "/assets/v4/cache-v1/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      source: "/assets/share-cards/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      source: "/assets/flags/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }];
  },
  async rewrites() {
    return [
      {
        source: "/@:username/card",
        destination: "/card/:username",
      },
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
