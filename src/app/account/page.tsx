"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";
import { ACTIVE_USER_KEY, STORAGE_KEY } from "@/lib/supabase/local-passport";
import { resetStoredCardSession } from "@/lib/stored-share-cards";
import type { TravellerPassportData } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfilePhotoChoice } from "@/components/ProfilePhotoChoice";

type Account = { id: string; email: string; available: boolean; pending: boolean };

export default function AccountPage() {
  const { ready, signedIn, activePassport } = usePassports();
  const [account, setAccount] = useState<Account | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    setAccount(null);
    setConfirmation("");
    setError("");
    const client = createClient();
    if (ready && signedIn && client) void (async () => {
      try {
        const { data: { user }, error: userError } = await client.auth.getUser();
        const { data: { session } } = await client.auth.getSession();
        if (userError || !user || !session || session.user.id !== user.id) throw new Error("Sign in again to manage your account.");
        const response = await fetch("/api/account/deletion", { cache: "no-store", signal: controller.signal,
          headers: { Authorization: `Bearer ${session.access_token}`, "X-Passport-Owner": user.id } });
        if (!response.ok) throw new Error("Account settings couldn’t be loaded. Refresh to try again.");
        const result = await response.json() as { available: boolean; pending?: boolean };
        if (current) setAccount({ id: user.id, email: user.email ?? "your signed-in Google account", available: result.available === true, pending: result.pending === true });
      } catch (cause) {
        if (current) setError(cause instanceof Error ? cause.message : "Account settings couldn’t be loaded.");
      }
    })();
    return () => { current = false; controller.abort(); };
  }, [ready, signedIn]);

  const deleteAccount = async () => {
    const client = createClient();
    if (!client || !account?.available || confirmation !== "DELETE" || deleting) return;
    const deletingOwner = account.id;
    setDeleting(true);
    setError("");
    try {
      const { data: { session } } = await client.auth.getSession();
      if (!session || session.user.id !== deletingOwner) throw new Error("The signed-in account changed. Refresh before continuing.");
      const response = await fetch("/api/account/deletion", { method: "POST", cache: "no-store",
        headers: { Authorization: `Bearer ${session.access_token}`, "X-Passport-Owner": deletingOwner, "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }) });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string; requestId?: string } | null;
        throw new Error(`${result?.error ?? "Account deletion failed. Please retry."}${result?.requestId ? ` Reference: ${result.requestId}` : ""}`);
      }
      // Remove only this verified owner's browser records, never other drafts.
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, TravellerPassportData>;
        for (const [handle, passport] of Object.entries(saved)) if (passport?.profile?.id === deletingOwner) {
          delete saved[handle];
          if (localStorage.getItem(ACTIVE_USER_KEY) === handle) localStorage.removeItem(ACTIVE_USER_KEY);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      } catch { /* Sign-out and a full navigation still clear in-memory owner data. */ }
      const { data: { session: latest } } = await client.auth.getSession();
      // Never sign out a different account that was opened while deletion ran.
      if (latest && latest.user.id !== deletingOwner) return;
      resetStoredCardSession();
      try { await client.auth.signOut({ scope: "local" }); }
      finally { window.location.replace("/"); }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Account deletion failed. Please retry.");
    } finally { setDeleting(false); }
  };

  return <main className="mx-auto max-w-2xl px-5 py-12 sm:py-20">
    <p className="eyebrow">Your account</p>
    <h1 className="mt-3 text-4xl text-[var(--ink)]">Account settings</h1>
    {!ready ? <div className="mt-6"><p role="status" className="sr-only">Loading your account…</p><Skeleton aria-hidden="true" className="h-64 rounded-2xl" /></div> : !signedIn ? <p className="mt-6"><Button asChild><Link prefetch={false} href="/onboarding?next=%2Faccount">Continue with Google</Link></Button></p> : <>
      {activePassport ? <p className="mt-6"><Link prefetch={false} href="/onboarding?edit=1" className="underline underline-offset-4">Edit passport and countries</Link></p> : null}
      <ProfilePhotoChoice />
      {account ? <Card asChild className="mt-10 rounded-2xl border-[var(--rule)] p-6"><section aria-labelledby="delete-account-title">
        <h2 id="delete-account-title" className="text-2xl">Delete account</h2>
        <p className="mt-3 break-words font-semibold">{account.email}</p>
        <p className="mt-3 text-sm leading-relaxed">Permanently delete your Travel Memories account, passport, stamps, memories, flights and stored share cards. This cannot be undone. Your Google account is not deleted.</p>
        {!account.available ? <p role="status" className="mt-5 text-sm">Account deletion isn’t available right now.</p> : <>
          {account.pending ? <p role="status" className="mt-5 text-sm">Deletion has started. Your passport is private and uploads are paused. Retry below to finish.</p> : null}
          <Label htmlFor="delete-confirmation" className="mt-5 block text-sm font-semibold">Type DELETE to confirm</Label>
          <Input id="delete-confirmation" value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" spellCheck={false} disabled={deleting}
            className="mt-2 block min-h-12 border-[var(--rule)] bg-[var(--paper)] px-4 py-0 text-base" />
          <Button type="button" variant="journal" className="mt-5" disabled={deleting || confirmation !== "DELETE"} onClick={deleteAccount}>
            {deleting ? "Deleting your account…" : "Permanently delete my account"}
          </Button>
          <p className="mt-3 text-xs leading-relaxed text-[var(--ink-soft)]">Once deletion starts, leave this page open. If it is interrupted, sign in and return here to finish.</p>
        </>}
      </section></Card> : !error ? <div className="mt-10"><p role="status" className="sr-only">Loading account settings…</p><Skeleton aria-hidden="true" className="h-64 rounded-2xl" /></div> : null}
    </>}
    {error ? <p role="alert" className="mt-5 text-sm text-[var(--coral-deep)]">{error}</p> : null}
  </main>;
}
