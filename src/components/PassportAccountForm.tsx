"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const CONFIRMATION_URL = "https://travel-memories-green.vercel.app/auth/callback";

export function PassportAccountForm() {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const confirmation = new URLSearchParams(window.location.search).get("confirmation");
    if (!confirmation) return;
    setMode("signin");
    setNotice(confirmation === "unavailable"
      ? "Sign in if you have confirmed your email. If you haven't, open the latest confirmation email first."
      : "Email confirmed. You can now sign in.");
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const client = createClient();
    if (!client || pending) return;
    setError("");
    setNotice("");
    setPending(true);
    try {
      const credentials = { email: email.trim(), password };
      if (mode === "signup") {
        const { data, error: authError } = await client.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: CONFIRMATION_URL },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNotice("Check your email for a confirmation link, then come back to sign in.");
          setMode("signin");
        }
      } else {
        const { error: authError } = await client.auth.signInWithPassword(credentials);
        if (authError) throw authError;
      }
      setPassword("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not continue. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-sm sm:p-8">
      <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">Travel Memories account</p>
      <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">
        {mode === "signup" ? "Make your passport" : "Sign in to your passport"}
      </h1>
      <p className="mt-2 text-sm text-[var(--ink-soft)]">Save your passport and stamps and open them on any device.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm text-[var(--ink)]">
          Email
          <input type="email" name="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2.5 text-base"
          />
        </label>
        <label className="block text-sm text-[var(--ink)]">
          Password
          <input type="password" name="password" autoComplete={mode === "signup" ? "new-password" : "current-password"}
            minLength={mode === "signup" ? 6 : undefined} required value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2.5 text-base"
          />
        </label>
        {notice ? <p role="status" className="text-sm text-[var(--ink-soft)]">{notice}</p> : null}
        {error ? <p role="alert" className="text-sm text-[var(--coral-deep)]">{error}</p> : null}
        <button type="submit" disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--coral)] py-3.5 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)] disabled:opacity-45">
          {pending ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <button type="button" disabled={pending} onClick={() => {
        setMode(mode === "signup" ? "signin" : "signup");
        setNotice("");
        setError("");
        setPassword("");
      }} className="mt-4 text-sm font-semibold text-[var(--ink)] underline underline-offset-4">
        {mode === "signup" ? "Already have an account? Sign in" : "New to Travel Memories? Create an account"}
      </button>
    </section>
  );
}
