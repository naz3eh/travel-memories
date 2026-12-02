"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PassportAccountForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("auth") === "unavailable") {
      setError("Google sign-in didn’t finish. Please try again.");
    }
  }, []);

  const continueWithGoogle = async () => {
    if (pending) return;
    const client = createClient();
    if (!client) { setError("Sign-in isn’t available here yet. Please try again shortly."); return; }
    setError("");
    setPending(true);
    try {
      // Supabase links the same verified email to the existing account.
      // Never find/merge accounts using a client-supplied email address.
      const { error: authError } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          scopes: "openid email profile",
          queryParams: { prompt: "select_account" },
        },
      });
      if (authError) throw authError;
    } catch {
      setError("Google sign-in isn’t available right now. Please try again shortly.");
      setPending(false);
    }
  };

  return <section className="onboarding-auth mx-auto max-w-xl rounded-3xl border border-[var(--rule)] p-7 text-center shadow-sm sm:p-10">
    <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--ink-soft)]">Your travel journal, made personal</p>
    <h1 className="font-display mt-3 text-4xl text-[var(--ink)] sm:text-5xl">Your next stamp starts here.</h1>
    <p className="mt-4 text-sm leading-relaxed text-[var(--ink-soft)]">Sign in, pick the places you’ve been, and open your passport. A little real ink, a lot of memories.</p>
    <button type="button" disabled={pending} onClick={() => void continueWithGoogle()}
      className="journal-button mt-7 w-full justify-center gap-3 py-3.5 disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.2 3-7.4ZM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a6 6 0 0 1-5.6-4.2H3.1v2.6A10 10 0 0 0 12 22Zm-5.6-8.1a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6ZM12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.8A9.7 9.7 0 0 0 12 2a10 10 0 0 0-8.9 5.5l3.3 2.6A6 6 0 0 1 12 5.9Z" /></svg>
      {pending ? "Taking you to Google…" : "Continue with Google"}<ArrowRight size={17} aria-hidden="true" />
    </button>
    {error ? <p role="alert" className="mt-4 text-sm text-[var(--ink)]">{error}</p> : null}
    <p className="mt-5 text-xs leading-relaxed text-[var(--ink-soft)]">Already have a passport? Use Google with the same email to keep it. We never ask to read your inbox.</p>
  </section>;
}
