"use client";

import { useEffect } from "react";
import { usePassports } from "@/lib/passport-store";
import { safeNextPath } from "@/lib/auth-routing";

/** Keep the route static without flashing the landing page in an auth handoff. */
export function LandingAuthGate({ children }: { children: React.ReactNode }) {
  const { ready, signedIn } = usePassports();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const next = safeNextPath(params.get("next"));
    // Recover older OAuth links that fell back to the Site URL.
    if (code) {
      const callback = new URLSearchParams({ code });
      if (next) callback.set("next", next);
      window.location.replace(`/auth/callback?${callback}`);
    } else if (ready && signedIn) {
      window.location.replace(`/auth/continue${next ? `?next=${encodeURIComponent(next)}` : ""}`);
    }
  }, [ready, signedIn]);
  if (!ready || signedIn || (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("code"))) {
    return <main className="onboarding-stage" role="status" aria-busy="true"><p>Opening your passport…</p></main>;
  }
  return children;
}
