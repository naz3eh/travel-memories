"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePassports } from "@/lib/passport-store";
import { createClient } from "@/lib/supabase/client";
import { isPassportHandle } from "@/lib/passport-handle";
import demos from "@/lib/demo-passports.json";

/** Public aliases work even in an older cached shell; private ones stay owner-only. */
export function PassportAliasBoundary({ username, children }: { username: string; children: React.ReactNode }) {
  const { ready, activeUsername } = usePassports();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setPending(false);
    if (!ready || username === activeUsername || Object.hasOwn(demos, username.toLowerCase())) return;
    const client = createClient();
    if (!client) return;
    let current = true;
    setPending(true);
    void Promise.resolve(client.rpc("resolve_passport_handle", { p_handle: username.toLowerCase() })).then(({ data }) => {
      if (!current) return;
      if (typeof data === "string" && isPassportHandle(data) && data !== username.toLowerCase()) {
        const path = window.location.pathname;
        const prefix = [`/@${encodeURIComponent(username)}`, `/u/${encodeURIComponent(username)}`]
          .find(value => path === value || path.startsWith(`${value}/`));
        if (prefix) {
          router.replace(`/@${data}${path.slice(prefix.length)}${window.location.search}${window.location.hash}`);
          return;
        }
      }
      setPending(false);
    }).catch(() => { if (current) setPending(false); });
    return () => { current = false; };
  }, [ready, activeUsername, username, router]);
  return pending ? <main className="onboarding-stage" role="status">Opening your passport…</main> : children;
}
