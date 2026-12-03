import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-static";

const topics = [
  ["What’s kept in my passport?", "Your places, real immigration stamps, travel memories and flight log. The demo passports are fictional examples. Your own passport is saved in this browser; use export in your flight log to keep a copy of those records."],
  ["How do stamp photos work?", "Crop to the stamp, then cover private areas before saving. The studio can suggest machine-readable-zone bands, but suggestions are not a privacy guarantee: check the whole photo for your name, face, passport number, barcodes and dates of birth. Solid redaction is safer than blur. Only save once you have checked the processed preview."],
  ["Does a photo keep its metadata?", "The stamp studio draws a new image in your browser. The saved derivative does not carry the original photo’s EXIF metadata. That does not remove text or faces visible in the pixels: you must crop or redact those yourself."],
  ["Can I import my flights?", "Yes. Open your passport’s Flights tab and choose Import CSV. Flighty exports are supported, and the preview lets you check column mapping, dates, airports, diversions and duplicates before importing. Booking references and PNRs are not kept in the imported flight record. Keep your source CSV as a backup."],
  ["How are points and traveller types calculated?", "Country rarity, continents, real stamp evidence, flights, land borders and memories contribute to your Traveller Score. Real ink adds 1.5× country credit (1.75× for ink-verified records). Transit alone does not count as a visited country. Your traveller type is a playful summary, not a ranking of how well you travel."],
  ["What happens when I share?", "A share card contains your display name, handle, traveller type and summary statistics, not your private stamp photos or flight details. It is a snapshot and will not update with later edits. A copied link can be opened by anyone who receives it. Private passports do not offer share-card export."],
  ["Why does the sky change?", "Day runs from 7am to 7pm in your local time; night runs through the evening. Your manual choice takes priority and is saved on this device. Reduced motion, data-saving and low-powered devices keep a lightweight painted globe instead of automatic 3D rotation."],
];
export default function HowItWorks() {
  return <main className="mx-auto max-w-3xl px-5 py-16"><p className="font-mono-code text-xs uppercase tracking-widest">The small print, simply put</p><h1 className="font-display mt-4 text-5xl">A little care for your keepsakes.</h1><div className="mt-10 space-y-3">{topics.map(([title, body]) => <details key={title} className="rounded-2xl border border-[var(--line)] bg-[var(--paper-elevated)] p-5"><summary className="cursor-pointer font-semibold">{title}</summary><p className="mt-4 text-sm leading-7 text-[var(--ink-soft)]">{body}</p></details>)}</div><Button asChild className="mt-8"><Link href="/onboarding">Create my passport ↗</Link></Button></main>;
}
