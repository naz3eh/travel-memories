"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/auth-routing";

type GoogleIdentity = {
  initialize(options: {
    client_id: string; nonce: string; auto_select: boolean; use_fedcm_for_button: boolean;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(element: HTMLElement, options: { type: string; theme: string; size: string; text: string; shape: string; width: number }): void;
  cancel(): void;
};
declare global { interface Window { google?: { accounts: { id: GoogleIdentity } } } }

export function GoogleSignInButton() {
  const mount = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  useEffect(() => {
    if (!scriptReady || !clientId || !mount.current || !window.google) return;
    let current = true;
    const button = mount.current;
    const google = window.google.accounts.id;
    void (async () => {
      // Hash to Google, raw nonce to Supabase. Never log either credential.
      const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
      const hashedNonce = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      if (!current) return;
      google.initialize({
        client_id: clientId, nonce: hashedNonce, auto_select: false, use_fedcm_for_button: true,
        callback: response => {
          if (!current || busy.current) return;
          const client = createClient();
          if (!client) { setError("Sign-in isn’t available here yet."); return; }
          busy.current = true;
          setPending(true);
          setError("");
          void (async () => {
            try {
              const { data, error: authError } = await client.auth.signInWithIdToken({ provider: "google", token: response.credential, nonce });
              if (authError || !data.session) throw authError ?? new Error("No verified session");
              const params = new URLSearchParams(window.location.search);
              const next = safeNextPath(params.get("next")) ?? (params.get("edit") === "1" ? "/onboarding?edit=1" : null);
              // Auth changes unmount this button; still complete the successful
              // handoff. Full navigation drops the previous owner's router cache.
              window.location.replace(`/auth/continue${next ? `?next=${encodeURIComponent(next)}` : ""}`);
            } catch {
              busy.current = false;
              if (current) { setError("Google sign-in didn’t finish. Please try again."); setPending(false); }
            }
          })();
        },
      });
      button.replaceChildren();
      google.renderButton(button, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", width: Math.min(360, button.clientWidth || 300) });
    })().catch(() => { if (current) setError("Google sign-in couldn’t load. Refresh to try again."); });
    return () => { current = false; google.cancel(); button.replaceChildren(); };
  }, [scriptReady, clientId]);

  return <>
    {clientId ? <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
      onReady={() => setScriptReady(true)} onError={() => setError("Google sign-in couldn’t load. Refresh to try again.")} /> : null}
    <div ref={mount} className={`mx-auto mt-7 flex min-h-11 w-full max-w-[360px] justify-center ${pending ? "pointer-events-none opacity-50" : ""}`} aria-hidden={pending} inert={pending} />
    {pending ? <p role="status" className="mt-3 text-sm">Opening your passport…</p> : !clientId ? <p role="status" className="text-sm">Google sign-in is being set up for this preview.</p> : !scriptReady && !error ? <p role="status" className="text-sm">Loading Google sign-in…</p> : null}
    {error ? <p role="alert" className="mt-4 text-sm">{error}</p> : null}
  </>;
}
