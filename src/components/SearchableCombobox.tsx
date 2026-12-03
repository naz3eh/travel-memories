"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentProps } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { CountryFlag } from "./CountryFlag";
import { matchesSearch } from "@/lib/search";
import { Command, CommandItem, CommandList, useCommandState } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export type ComboboxOption = {
  value: string;
  label: string;
  description?: string;
  countryCode?: string;
  keywords?: readonly string[];
};

export type SearchableComboboxProps = {
  id?: string;
  label: string;
  options: readonly ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  loading?: boolean;
  emptyMessage?: string;
  onQueryChange?: (query: string) => void;
  className?: string;
};

const searchInput = "rounded-none border-0 bg-transparent p-0 text-base";

// Our own input drives cmdk (which owns the highlighted option, arrows and
// Enter) so it keeps its id, visible label and a truthful aria-expanded.
function ComboboxInput({ open, listId, onStart, ...props }: ComponentProps<"input"> & {
  open: boolean;
  listId?: string;
  onStart?: () => void;
}) {
  const activeId = useCommandState(state => state.selectedItemId);
  return <Input role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
    aria-controls={open ? listId : undefined} aria-activedescendant={open ? activeId : undefined}
    {...props}
    onKeyDown={event => {
      if (!open) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); onStart?.(); }
        // Closed: keys behave like a plain field, so Enter still submits the form.
        event.stopPropagation();
      } else if (event.key === "Home" || event.key === "End") event.stopPropagation(); // caret keys
    }} />;
}

export function SearchableCombobox({ id, label, options, value, onChange,
  placeholder = "Search…", disabled = false, required = false, loading = false,
  emptyMessage = "No matches. Try another name or code.", onQueryChange, className = "",
}: SearchableComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? `combobox-${generatedId}`;
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [listId, setListId] = useState<string>();
  const [inDialog, setInDialog] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const selected = options.find(option => option.value === value);
  const matches = useMemo(() => options.filter(option =>
    matchesSearch(query, [option.label, option.value, option.description ?? "", ...(option.keywords ?? [])])), [options, query]);
  const shown = matches.slice(0, 60);
  const firstShown = shown[0]?.value ?? "";
  const listRef = useCallback((node: HTMLDivElement | null) => setListId(node?.id), []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => { setMobile(media.matches); setOpen(false); };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Highlight the first match whenever the list opens or the results change.
  useEffect(() => { setActive(firstShown); }, [firstShown, query, open]);

  const updateQuery = (next: string) => { setQuery(next); onQueryChange?.(next); };
  const start = () => {
    // Inside a modal the list must stack above it.
    setInDialog(Boolean(field.current?.closest('[data-slot="dialog-content"]')));
    updateQuery("");
    setOpen(true);
  };
  const choose = (next: string) => { onChange(next); updateQuery(""); setOpen(false); };

  const results = <CommandList ref={listRef} label={label} aria-busy={loading} className={mobile ? "max-h-[50dvh]" : "max-h-[300px]"}>
    {loading ? <p role="status" className="p-4 text-sm">Searching…</p> : null}
    {!loading && !shown.length ? <p role="status" className="p-4 text-sm">{emptyMessage}</p> : null}
    {shown.map(option => <CommandItem key={option.value} value={option.value} onSelect={() => choose(option.value)}
      onMouseDown={event => event.preventDefault()}
      className={`min-h-[52px] gap-3 px-3.5 py-2.5 text-[var(--ink)] data-[selected=true]:bg-[var(--paper-warm)] ${option.value === value ? "font-bold" : ""}`}>
      {option.countryCode ? <CountryFlag code={option.countryCode} decorative /> : null}
      <span className="min-w-0 flex-1 text-left"><span className="block">{option.label}</span>
        {option.description ? <span className="block text-xs text-[var(--ink-soft)]">{option.description}</span> : null}</span>
      {option.value === value ? <Check size={17} aria-hidden="true" /> : null}
    </CommandItem>)}
    {matches.length > shown.length ? <p className="px-4 py-2 text-xs text-[var(--ink-soft)]">Keep typing to narrow {matches.length.toLocaleString()} results.</p> : null}
  </CommandList>;

  const command = (children: React.ReactNode) => <Command shouldFilter={false} loop vimBindings={false} value={active} onValueChange={setActive}>{children}</Command>;
  const leading = selected?.countryCode ? <CountryFlag code={selected.countryCode} decorative /> : <Search size={16} aria-hidden="true" />;
  const trailing = value ? <button type="button" aria-label={`Clear ${label}`} disabled={disabled} className="search-combobox-clear"
    onMouseDown={event => event.preventDefault()} onClick={() => choose("")}><X size={17} /></button> : <ChevronDown size={16} aria-hidden="true" />;

  return <div className={`relative min-w-0 text-[var(--ink)] ${className}`}>
    <Label id={`${inputId}-label`} htmlFor={inputId} className="mb-1.5 block text-sm font-medium">{label}{required ? " *" : ""}</Label>
    {mobile ? <Sheet open={open} onOpenChange={next => { if (next) start(); else setOpen(false); }}>
      <div ref={field} className="search-combobox-field">
        {leading}
        <SheetTrigger id={inputId} disabled={disabled} className="min-w-0 flex-1 truncate text-left">
          {selected?.label || placeholder}
        </SheetTrigger>
        {trailing}
      </div>
      {/* Bottom sheet above any page or modal, as the native top-layer sheet was. */}
      <SheetContent side="bottom" showCloseButton={false} aria-describedby={undefined}
        onOpenAutoFocus={event => { event.preventDefault(); sheetInput.current?.focus(); }}
        overlayClassName="z-[80] bg-[color-mix(in_srgb,var(--scrim)_50%,transparent)] supports-backdrop-filter:backdrop-blur-none"
        className="z-[80] max-h-[85dvh] gap-0 rounded-t-[24px] border border-[var(--rule)] bg-[var(--paper)] pb-[max(12px,env(safe-area-inset-bottom))] text-base text-[var(--ink)] shadow-none">
        {command(<>
          <div className="flex items-center justify-between gap-4 p-4">
            <SheetTitle className="font-display text-2xl font-normal">{label}</SheetTitle>
            <button type="button" onClick={() => setOpen(false)} aria-label={`Close ${label}`} className="search-combobox-clear"><X size={22} /></button>
          </div>
          <div className="search-combobox-sheet-search">
            <Search size={18} aria-hidden="true" />
            <ComboboxInput ref={sheetInput} open listId={listId} aria-label={`Search ${label}`} type="search"
              placeholder={placeholder} value={query} onChange={event => updateQuery(event.target.value)}
              className={searchInput} />
            {query || value ? <button type="button" className="search-combobox-clear" aria-label={`Clear ${label}`}
              onClick={() => { if (query) updateQuery(""); else choose(""); }}><X size={17} /></button> : null}
          </div>
          {results}
        </>)}
      </SheetContent>
    </Sheet> : <Popover open={open} onOpenChange={next => { if (!next) setOpen(false); }}>
      {command(<>
        <PopoverAnchor asChild>
          <div ref={field} className="search-combobox-field">
            {leading}
            <ComboboxInput id={inputId} open={open} listId={listId} onStart={start} type="text"
              disabled={disabled} required={required} placeholder={placeholder}
              value={open ? query : selected?.label ?? ""}
              onFocus={start} onClick={() => { if (!open) start(); }}
              onChange={event => { updateQuery(event.target.value); setOpen(true); }}
              className={searchInput} />
            {trailing}
          </div>
        </PopoverAnchor>
        <PopoverContent align="start" sideOffset={7}
          onOpenAutoFocus={event => event.preventDefault()}
          onCloseAutoFocus={event => event.preventDefault()}
          onInteractOutside={event => { if (field.current?.contains(event.target as Node)) event.preventDefault(); }}
          className={`${inDialog ? "z-[80]" : "z-[60]"} w-(--radix-popover-trigger-width) gap-0 overflow-hidden rounded-[15px] border border-[var(--rule)] bg-[var(--paper)] p-0 text-base text-[var(--ink)] shadow-[0_12px_35px_#0002] ring-0`}>
          {results}
        </PopoverContent>
      </>)}
    </Popover>}
  </div>;
}
