"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { googleAvatarUrl } from "@/lib/avatar";
import { calculateTravellerScore } from "@/lib/scoring";
import type { TravellerPassportData } from "@/lib/types";

// Loaded on demand by SiteHeader: only signed-in visitors on wide screens see it.
export type AccountLink = { href: string; label: string; icon: LucideIcon };

const menuItemClass =
  "cursor-pointer gap-2.5 rounded-lg px-3 py-2.5 font-medium text-[var(--ink)] focus:bg-[var(--paper-warm)] focus:text-[var(--ink)]";

export function AccountMenu({ username, displayName, avatarUrl, passport, links, signingOut, onSignOut }: {
  username: string;
  displayName: string;
  avatarUrl?: string;
  /** The owner's passport, for the traveller-class mascot shown when there is no photo. */
  passport?: TravellerPassportData | null;
  links: AccountLink[];
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const photo = googleAvatarUrl(avatarUrl, 56);
  const mascot = useMemo(() => passport ? calculateTravellerScore(passport).travellerClass : null, [passport]);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className="group inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)] py-1.5 pl-1.5 pr-3 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper-warm)]"
      >
        <Avatar className="h-7 w-7 after:hidden">
          {photo ? <AvatarImage src={photo} alt="" width={28} height={28} referrerPolicy="no-referrer" /> : null}
          {mascot ? (
            <AvatarFallback aria-hidden="true" className="bg-[var(--paper-warm)]">
              <img src={mascot.mascotAsset} alt="" width={28} height={28} className="h-full w-full object-contain p-0.5" />
            </AvatarFallback>
          ) : (
            <AvatarFallback aria-hidden="true" className="bg-[var(--coral)] text-xs font-bold text-[#FCF8F2]">
              {(displayName || username).charAt(0).toUpperCase()}
            </AvatarFallback>
          )}
        </Avatar>
        <span className="max-w-[180px] truncate">@{username}</span>
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        aria-label="Account"
        // Tab leaves the menu, as it did before; Radix otherwise traps it.
        onKeyDown={(event) => { if (event.key === "Tab") setOpen(false); }}
        className="w-56 overflow-visible rounded-2xl border border-[var(--line)] bg-[var(--paper-elevated)] p-1.5 shadow-lg ring-0"
      >
        {links.map(({ href, label, icon: ItemIcon }) => (
          <DropdownMenuItem key={href} asChild className={menuItemClass}>
            <Link prefetch={false} href={href}>
              <ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator className="mx-2 bg-[var(--line)]" />
        <DropdownMenuItem disabled={signingOut} onSelect={onSignOut} className={`${menuItemClass} text-[var(--ink-soft)]`}>
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
