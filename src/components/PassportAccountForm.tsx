"use client";

import { useEffect, useState } from "react";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { Card } from "@/components/ui/card";

export function PassportAccountForm() {
  const [error, setError] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("auth") === "unavailable") {
      setError("Google sign-in didn’t finish. Please try again.");
    }
  }, []);

  return <Card asChild className="onboarding-auth mx-auto max-w-xl border-[var(--rule)] p-7 text-center shadow-sm sm:p-10"><section>
    <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--ink-soft)]">Your travel journal, made personal</p>
    <h1 className="font-display mt-3 text-4xl text-[var(--ink)] sm:text-5xl">Your next stamp starts here.</h1>
    <p className="mt-4 text-sm leading-relaxed text-[var(--ink-soft)]">Sign in, pick your places, and open your passport.</p>
    <GoogleSignInButton />
    {error ? <p role="alert" className="mt-4 text-sm text-[var(--ink)]">{error}</p> : null}
    <p className="mt-5 text-xs leading-relaxed text-[var(--ink-soft)]">Use the same Google account to keep your passport. We never read your inbox.</p>
  </section></Card>;
}
