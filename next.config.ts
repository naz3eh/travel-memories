import type { NextConfig } from "next";
import { resolveSupabaseConfiguration } from "./src/lib/supabase/environment";

resolveSupabaseConfiguration({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  vercelEnvironment: process.env.VERCEL_ENV ?? "",
  vercelGitCommitRef: process.env.VERCEL_GIT_COMMIT_REF ?? "",
  nodeEnvironment: process.env.NODE_ENV ?? "",
  previewProjectRef: process.env.PREVIEW_SUPABASE_PROJECT_REF ?? "",
});

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "",
    NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF: process.env.VERCEL_ENV === "preview"
      ? process.env.VERCEL_GIT_COMMIT_REF ?? ""
      : "",
    NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF: process.env.VERCEL_ENV === "production"
      ? ""
      : process.env.PREVIEW_SUPABASE_PROJECT_REF ?? "",
  },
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
