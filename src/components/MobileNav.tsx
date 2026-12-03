"use client";

import type { RefObject } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import type { AccountLink } from "@/components/AccountMenu";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

// Mobile menu, loaded by SiteHeader on the first tap of its menu button.
export function MobileNav({ open, onOpenChange, returnFocusTo, navLinks, accountLinks, signingOut, onSignOut, ctaHref, ctaLabel }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: RefObject<HTMLButtonElement | null>;
  navLinks: { href: string; label: string }[];
  accountLinks: AccountLink[] | null;
  signingOut: boolean;
  onSignOut: () => void;
  ctaHref: string;
  ctaLabel: string;
}) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="top"
        aria-describedby={undefined}
        // No Radix trigger: return focus to the header's menu button.
        onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusTo.current?.focus(); }}
        overlayClassName="bg-transparent supports-backdrop-filter:backdrop-blur-none"
        className="gap-0 border-t border-[var(--line)] text-base data-[side=top]:top-20 data-[side=top]:border-b-0 bg-[var(--paper)] px-4 py-5 shadow-none xl:hidden"
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <nav aria-label="Mobile navigation" className="flex flex-col gap-4">
          {accountLinks ? (
            <>
              {accountLinks.map(({ href, label, icon: ItemIcon }) => (
                <Link
                  prefetch={false}
                  key={href}
                  href={href}
                  onClick={close}
                  className="flex items-center gap-2.5 text-sm font-semibold text-[var(--ink)]"
                >
                  <ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              ))}
              <Separator className="bg-[var(--line)]" />
              <button
                type="button"
                disabled={signingOut}
                onClick={onSignOut}
                className="flex items-center gap-2.5 text-left text-sm font-semibold text-[var(--ink-soft)]"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
              <Separator className="bg-[var(--line)]" />
            </>
          ) : null}
          {navLinks.map((item) => (
            <Link
              prefetch={false}
              key={item.href}
              href={item.href}
              onClick={close}
              className="font-mono-code text-[13px] uppercase tracking-[0.12em] text-[var(--ink)] opacity-85 hover:opacity-100"
            >
              {item.label}
            </Link>
          ))}
          <Link
            prefetch={false}
            href={ctaHref}
            onClick={close}
            className="font-mono-code mt-2 inline-flex justify-center rounded-full bg-[var(--coral)] px-4 py-3 text-[12px] uppercase tracking-[0.1em] text-[#FCF8F2]"
          >
            {ctaLabel}
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
