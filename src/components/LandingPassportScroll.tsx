"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StampVisual } from "./StampVisual";
import type { Profile, Stamp } from "@/lib/types";

type Spread = { left: Stamp[] | null; right: Stamp[] };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function Leaf({ stamps, cover = false, profile, number }: { stamps: Stamp[] | null; cover?: boolean; profile: Profile; number: number }) {
  if (cover) return <div className="landing-book-cover">
    <span className="wordmark">Travel Memories</span><span className="landing-book-cover-seal" aria-hidden="true">✳</span>
    <span>THE LITTLE PLACES THAT STAY WITH YOU</span><strong>{profile.displayName}’s travel journal</strong>
  </div>;
  return <div className="passport-visa-page landing-book-paper">
    <header><span>TRAVEL MEMORIES · {profile.displayName}</span><span>{String(number).padStart(2, "0")}</span></header>
    <div className="landing-book-stamps">
      {stamps?.map((stamp, index) => <div key={stamp.id} className={`landing-book-stamp landing-book-stamp-${index}`}>
        <StampVisual stamp={stamp} hideExactDates={profile.hideExactDates} appearance="ink" />
      </div>)}
      {!stamps?.length ? <p className="landing-book-empty">More little journeys to come.</p> : null}
    </div>
    <footer>{stamps?.length ? "A small stamp, a whole story." : "The best pages are still ahead."}</footer>
  </div>;
}

export function LandingPassportScroll({ profile, stamps }: { profile: Profile; stamps: Stamp[] }) {
  const [mobile, setMobile] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reducedPage, setReducedPage] = useState(0);
  const section = useRef<HTMLDivElement>(null);
  const sheets = useRef<(HTMLDivElement | null)[]>([]);
  const animation = useRef(0);
  const snapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pages = useMemo(() => {
    const photos: Stamp[] = [], illustrations: Stamp[] = [];
    const seen = new Set<string>();
    for (const stamp of stamps.filter(stamp => !stamp.isHidden)) {
      const photo = stamp.kind === "real" && stamp.redactedImageUrl && !stamp.redactedImageUrl.endsWith(".svg");
      const key = photo ? stamp.redactedImageUrl! : `${stamp.countryCode}/${stamp.portOfEntry}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (photo) photos.push(stamp);
      // Old demo SVG stand-ins reused other countries' artwork (IST/LIS/ATH).
      // Render original country-specific illustrations instead.
      else illustrations.push({ ...stamp, kind: "generated", redactedImageUrl: undefined, inkVerified: false });
    }
    // Four unique real photos, four physical leaves: every leaf mixes real ink
    // with illustrations, without repeating a photo to fill desktop spreads.
    return photos.slice(0, 4).map((photo, index) => [photo, ...illustrations.slice(index * 2, index * 2 + 2)]);
  }, [stamps]);
  const spreads = useMemo<Spread[]>(() => Array.from({ length: mobile ? pages.length : Math.ceil(pages.length / 2) }, (_, index) => mobile
    ? { left: null, right: pages[index] ?? [] }
    : { left: pages[index * 2] ?? [], right: pages[index * 2 + 1] ?? [] }),
    [mobile, pages]);
  const steps = Math.max(1, spreads.length - 1);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width:767px)");
    const motion = window.matchMedia("(prefers-reduced-motion:reduce)");
    const update = () => { setMobile(narrow.matches); setReduced(motion.matches); };
    update();
    narrow.addEventListener("change", update);
    motion.addEventListener("change", update);
    return () => { narrow.removeEventListener("change", update); motion.removeEventListener("change", update); };
  }, []);

  useEffect(() => {
    if (reduced) return;
    const measure = () => {
      const node = section.current;
      if (!node) return { top: 0, travel: 1 };
      return { top: window.scrollY + node.getBoundingClientRect().top,
        travel: Math.max(1, node.offsetHeight - window.innerHeight) };
    };
    const read = () => {
      animation.current = 0;
      const { top, travel } = measure();
      setProgress(clamp((window.scrollY - top) / travel * steps, 0, steps));
    };
    const onScroll = () => {
      if (!animation.current) animation.current = requestAnimationFrame(read);
      clearTimeout(snapTimer.current);
      snapTimer.current = setTimeout(() => {
        const { top, travel } = measure();
        if (window.scrollY < top || window.scrollY > top + travel) return;
        const snapped = top + Math.round(clamp((window.scrollY - top) / travel * steps, 0, steps)) * travel / steps;
        if (Math.abs(snapped - window.scrollY) > 8) window.scrollTo({ top: snapped, behavior: "smooth" });
      }, 180);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", read);
    read();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", read);
      clearTimeout(snapTimer.current);
      cancelAnimationFrame(animation.current);
    };
  }, [mobile, reduced, steps]);

  const turnTo = (target: number) => {
    const page = clamp(target, 0, steps);
    if (reduced) {
      setReducedPage(page);
      sheets.current[page]?.scrollIntoView({ behavior: "auto", block: "center" });
      return;
    }
    const node = section.current;
    if (!node) return;
    const top = window.scrollY + node.getBoundingClientRect().top;
    const travel = Math.max(1, node.offsetHeight - window.innerHeight);
    window.scrollTo({ top: top + page * travel / steps, behavior: "smooth" });
  };
  const index = clamp(Math.floor(progress), 0, steps);
  const fraction = progress - index;
  const current = spreads[index], next = spreads[Math.min(index + 1, steps)];
  const nearest = reduced ? reducedPage : Math.round(progress);
  const label = mobile ? "Page" : "Spread";
  const controls = <div className="landing-book-controls" role="group" aria-label="Passport page navigation">
    <button type="button" aria-label="Previous page" disabled={nearest === 0} onClick={() => turnTo(nearest - 1)}><ChevronLeft size={18} /></button>
    <p aria-live="polite">{label} {nearest + 1} of {spreads.length}</p>
    <button type="button" aria-label="Next page" disabled={nearest === steps} onClick={() => turnTo(nearest + 1)}><ChevronRight size={18} /></button>
  </div>;

  if (reduced) return <div className="landing-book-reduced" aria-label="Sam's travel journal">
    {spreads.map((spread, page) => <div key={page} className="landing-book-pages" ref={node => { sheets.current[page] = node; }}>
      {!mobile && <div className="landing-book-left"><Leaf stamps={spread.left} profile={profile} number={page * 2 + 1} /></div>}
      <div className="landing-book-right"><Leaf stamps={spread.right} profile={profile} number={mobile ? page + 1 : page * 2 + 2} /></div>
    </div>)}
    {controls}
  </div>;

  return <div ref={section} className="landing-book-scroll" style={{ height: `${100 + steps * (mobile ? 72 : 100)}svh` }}>
    <div className="landing-book-sticky">
      <div className="landing-book-title"><span>Sam’s travel journal</span><span>SCROLL TO TURN THE PAGES ↓</span></div>
      <div className="landing-book-pages" role="img" aria-label={`Travel journal ${label.toLowerCase()} ${nearest + 1} of ${spreads.length}`}>
        {!mobile && <div className="landing-book-left"><Leaf stamps={current.left} profile={profile} number={index * 2 + 1} /></div>}
        <div className="landing-book-right"><Leaf stamps={next.right} profile={profile} number={mobile ? Math.min(index + 2, pages.length) : (Math.min(index + 1, spreads.length - 1)) * 2 + 2} /></div>
        {index < steps && <div className="landing-book-leaf" style={{ transform: `rotateY(${-180 * fraction}deg)` }}>
          <div className="landing-book-front"><Leaf stamps={current.right} profile={profile} number={mobile ? index + 1 : index * 2 + 2} /></div>
          {!mobile && <div className="landing-book-back"><Leaf stamps={next.left} profile={profile} number={index * 2 + 3} /></div>}
        </div>}
      </div>
      {controls}
    </div>
  </div>;
}
