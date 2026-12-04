"use client";

import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cleanHandleAlternatives } from "@/lib/passport-handle";
import { isAccountPassportHandle } from "@/lib/supabase/local-passport";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PassportHandleField({ value, onChange, currentHandle, alias, displayName, disabled, readOnly, onAvailability }: {
  value: string; onChange: (value: string) => void; currentHandle?: string; alias?: string; displayName?: string; disabled?: boolean; readOnly?: boolean;
  onAvailability: (available: boolean | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<"checking" | "available" | "taken" | "invalid" | "error">("checking");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setAlternatives([]);
    if (!isAccountPassportHandle(value)) { setStatus("invalid"); onAvailability(false); return; }
    if (value === currentHandle) { setStatus("available"); onAvailability(true); return; }
    const client = createClient();
    if (!client) { setStatus("available"); onAvailability(true); return; }
    setStatus("checking"); onAvailability(null);
    const timer = window.setTimeout(() => {
      void (async () => {
        const result = await client.rpc("is_passport_handle_available", { p_handle: value });
        if (!current) return;
        if (result.error) { setStatus("error"); onAvailability(null); return; }
        const available = result.data === true;
        setStatus(available ? "available" : "taken"); onAvailability(available);
        if (!available) {
          const suggestions = await Promise.all(cleanHandleAlternatives(value, displayName).map(async handle => {
            const check = await client.rpc("is_passport_handle_available", { p_handle: handle });
            return !check.error && check.data === true ? handle : null;
          }));
          if (current) setAlternatives(suggestions.filter((handle): handle is string => handle !== null));
        }
      })().catch(() => { if (current) { setStatus("error"); onAvailability(null); } });
    }, 300);
    return () => { current = false; window.clearTimeout(timer); };
  }, [value, currentHandle, displayName, onAvailability, attempt]);

  return <div className="mt-4 text-sm">
    {readOnly ? <>
      <p className="country-editor-chip max-w-full"><span className="min-w-0 truncate">Your passport: @{value}</span></p>
      <p className="mt-2 text-xs text-[var(--ink-soft)]">Handle changes will be available after this update goes live.</p>
    </> : <>
    <button type="button" disabled={disabled} className="country-editor-chip max-w-full" aria-expanded={editing} onClick={() => setEditing(open => !open)}>
      <span className="min-w-0 truncate">Your passport: @{value}</span><Pencil className="shrink-0" size={13} aria-hidden="true" />
    </button>
    {editing ? <Label className="mt-3 block max-w-sm">Passport handle
      <Input className="mt-1 block min-h-12 border-[var(--rule)] bg-[var(--paper)] py-0 text-base"
        value={value} maxLength={30} autoCapitalize="none" autoComplete="off" spellCheck={false} disabled={disabled}
        onChange={event => onChange(event.target.value.toLowerCase())} aria-describedby="passport-handle-status" />
    </Label> : null}
    <p id="passport-handle-status" role="status" className="mt-2 text-xs text-[var(--ink-soft)]">
      {status === "checking" ? "Checking your handle…" : status === "taken" ? "That handle is taken. Try another." : status === "invalid" ? "Use up to 30 letters, numbers, dots or underscores; no dot at either end." : status === "error" ? "Couldn’t check your handle. Edit it or try again shortly." : currentHandle ? "Available · your privacy stays the same." : "Your handle is visible to everyone."}
    </p>
    {status === "error" ? <Button type="button" disabled={disabled} variant="link" size="touch" onClick={() => setAttempt(value => value + 1)}>Retry handle check</Button> : null}
    {alternatives.length ? <div className="mt-2 flex flex-wrap gap-2">{alternatives.map(handle => <button type="button" className="country-editor-chip" disabled={disabled} key={handle} onClick={() => onChange(handle)}>@{handle}</button>)}</div> : null}
    {alias && alias !== value && currentHandle ? <Button type="button" variant="link" size="touch" className="mt-2" disabled={disabled} onClick={() => { onChange(alias); setEditing(true); }}>Use @{alias} instead</Button> : null}
    </>}
  </div>;
}
