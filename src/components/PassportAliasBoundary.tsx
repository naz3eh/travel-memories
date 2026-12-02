"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";

/** Resolve a private old handle only inside its verified owner's session. */
export function PassportAliasBoundary({ username, children }: { username: string; children: React.ReactNode }) {
  const { ready, signedIn, activeUsername } = usePassports();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setPending(false);
    if (!ready || !signedIn || !activeUsername || username === activeUsername) return;
    const client = createClient();
    if (!client) return;
    let current = true;
    setPending(true);
    void client.rpc("resolve_passport_handle", { p_handle: username }).then(({ data }) => {
      if (!current) return;
      if (data === activeUsername) {
        const path = window.location.pathname;
        const prefix = [`/@${encodeURIComponent(username)}`, `/u/${encodeURIComponent(username)}`]
          .find(value => path === value || path.startsWith(`${value}/`));
        if (prefix) {
          router.replace(`/@${activeUsername}${path.slice(prefix.length)}${window.location.search}${window.location.hash}`);
          return;
        }
      }
      setPending(false);
    }).catch(() => { if (current) setPending(false); });
    return () => { current = false; };
  }, [ready, signedIn, activeUsername, username, router]);
  return pending ? <main className="onboarding-stage" role="status">Opening your passport…</main> : children;
}
