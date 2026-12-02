"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { CountryFlag } from "./CountryFlag";
import { matchesSearch } from "@/lib/search";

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

export function SearchableCombobox({ id, label, options, value, onChange,
  placeholder = "Search…", disabled = false, required = false, loading = false,
  emptyMessage = "No matches. Try another name or code.", onQueryChange, className = "",
}: SearchableComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? `combobox-${generatedId}`;
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const selected = options.find(option => option.value === value);
  const matches = useMemo(() => options.filter(option =>
    matchesSearch(query, [option.label, option.value, option.description ?? "", ...(option.keywords ?? [])])), [options, query]);
  const shown = matches.slice(0, 60);
  const listId = `${inputId}-${mobile ? "sheet" : "desktop"}-list`;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => { setMobile(media.matches); setOpen(false); };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mobile || !dialog.current) return;
    if (open && !dialog.current.open) { dialog.current.showModal(); sheetInput.current?.focus(); }
    else if (!open && dialog.current.open) dialog.current.close();
  }, [open, mobile]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => { setActive(0); }, [query, open]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId, open]);

  const updateQuery = (next: string) => { setQuery(next); setActive(0); onQueryChange?.(next); };
  const close = () => { setOpen(false); if (mobile) trigger.current?.focus(); };
  const choose = (next: string) => { onChange(next); updateQuery(""); close(); };
  const start = () => { updateQuery(""); setOpen(true); };
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) { start(); return; }
      setActive(current => shown.length ? (current + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length : 0);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (shown[active]) choose(shown[active].value);
    } else if (event.key === "Escape" && open) { event.preventDefault(); close(); }
    else if (event.key === "Tab" && !mobile) setOpen(false);
  };

  const results = <div id={listId} role="listbox" aria-label={label} aria-busy={loading} className="search-combobox-options">
    {loading ? <p role="status" className="p-4 text-sm">Searching…</p> : null}
    {!loading && !shown.length ? <p role="status" className="p-4 text-sm">{emptyMessage}</p> : null}
    {shown.map((option, index) => <button type="button" role="option" tabIndex={-1}
      id={`${listId}-${index}`} aria-selected={option.value === value} key={option.value}
      className={`search-combobox-option ${active === index ? "is-active" : ""}`}
      onMouseDown={event => event.preventDefault()} onPointerMove={() => setActive(index)} onClick={() => choose(option.value)}>
      {option.countryCode ? <CountryFlag code={option.countryCode} decorative /> : null}
      <span className="min-w-0 flex-1 text-left"><span className="block">{option.label}</span>
        {option.description ? <span className="block text-xs text-[var(--ink-soft)]">{option.description}</span> : null}</span>
      {option.value === value ? <Check size={17} aria-hidden="true" /> : null}
    </button>)}
    {matches.length > shown.length ? <p className="px-4 py-2 text-xs text-[var(--ink-soft)]">Keep typing to narrow {matches.length.toLocaleString()} results.</p> : null}
  </div>;

  return <div ref={root} className={`search-combobox ${className}`}>
    <label id={`${inputId}-label`} htmlFor={inputId} className="mb-1.5 block text-sm font-medium">{label}{required ? " *" : ""}</label>
    <div className="search-combobox-field">
      {selected?.countryCode ? <CountryFlag code={selected.countryCode} decorative /> : <Search size={16} aria-hidden="true" />}
      {mobile ? <button ref={trigger} id={inputId} type="button" disabled={disabled} aria-haspopup="dialog"
        aria-expanded={open} onClick={start} className="min-w-0 flex-1 truncate text-left">
        {selected?.label || placeholder}
      </button> : <input ref={input} id={inputId} role="combobox" autoComplete="off" type="text"
        aria-expanded={open} aria-controls={open ? listId : undefined} aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        disabled={disabled} required={required} placeholder={placeholder}
        value={open ? query : selected?.label ?? ""}
        onFocus={start} onClick={() => { if (!open) start(); }} onChange={event => { updateQuery(event.target.value); setOpen(true); }}
        onKeyDown={keys} onBlur={event => { if (!root.current?.contains(event.relatedTarget as Node)) close(); }} />}
      {value ? <button type="button" aria-label={`Clear ${label}`} disabled={disabled}
        className="search-combobox-clear" onMouseDown={event => event.preventDefault()} onClick={() => choose("")}><X size={17} /></button> : <ChevronDown size={16} aria-hidden="true" />}
    </div>
    {!mobile && open ? <div className="search-combobox-popup">{results}</div> : null}
    {mobile ? <dialog ref={dialog} aria-labelledby={`${inputId}-sheet-title`} className="search-combobox-sheet"
      onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
      onKeyDown={event => {
        if (event.key !== "Tab") return;
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled):not([tabindex="-1"])'));
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
      <div className="flex items-center justify-between gap-4 p-4"><h2 id={`${inputId}-sheet-title`} className="font-display text-2xl">{label}</h2>
        <button type="button" onClick={close} aria-label={`Close ${label}`} className="search-combobox-clear"><X size={22} /></button></div>
      <div className="search-combobox-sheet-search"><Search size={18} aria-hidden="true" />
        <input ref={sheetInput} aria-label={`Search ${label}`} role="combobox" type="search" autoComplete="off"
          aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
          placeholder={placeholder} value={query} onChange={event => updateQuery(event.target.value)} onKeyDown={keys} />
        {query || value ? <button type="button" className="search-combobox-clear" aria-label={`Clear ${label}`} onClick={() => { if (query) updateQuery(""); else choose(""); }}><X size={17} /></button> : null}
      </div>
      {results}
    </dialog> : null}
  </div>;
}
