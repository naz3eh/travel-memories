import Link from "next/link";
import { ArrowUpRight, Globe2 } from "lucide-react";
import { JournalGlobe } from "@/components/JournalGlobe";
import { LandingPassport } from "@/components/LandingDemos";
import { LandingClassReveal } from "@/components/LandingClassReveal";
import { DEMO_SAM_DATA, DEMO_MAYA_DATA } from "@/lib/demo-data";
import { calculateTravellerScore } from "@/lib/scoring";
import { LandingAuthGate } from "@/components/LandingAuthGate";

export const dynamic = "force-static";

export default function HomePage() {
  const sam = calculateTravellerScore(DEMO_SAM_DATA);
  const maya = calculateTravellerScore(DEMO_MAYA_DATA);
  return <LandingAuthGate><main className="journal-landing">
    <div className="journal-sky">
      <div className="journal-stars" aria-hidden="true" /><div className="journal-moon" aria-hidden="true" />
      <section className="journal-hero" aria-labelledby="hero-title">
        <div className="journal-hero-copy">
          <p className="journal-eyebrow">A little world of your own</p>
          <h1 id="hero-title"><span>Create memories.</span><br /><em>Collect stamps.</em></h1>
          <p className="journal-support">The places you go, the ink you keep. A passport that’s yours forever.</p>
          <div className="journal-actions"><Link prefetch={false} className="journal-button" href="/onboarding">Create my passport <ArrowUpRight size={17} /></Link><Link prefetch={false} className="journal-text-link" href="/@demo">Take a little look <span aria-hidden="true">↓</span></Link></div>
          <p className="journal-aside">No queues. Not even the fun airport kind.</p>
        </div>
        <div className="journal-hero-art">
          <p className="journal-hand-note" aria-hidden="true">a whole world<br />worth keeping ↘</p>
          <JournalGlobe />
          <Link prefetch={false} href="/@demo" className="journal-passport-peek"><Globe2 size={30} aria-hidden="true" /><div><span className="wordmark">Travel Memories</span><p>@demo · {sam.travellerClass.name}</p></div><ArrowUpRight size={17} aria-hidden="true" /></Link>
          <div className="journal-postmark" aria-hidden="true"><span>31°38′N 07°59′W</span><b>MARRAKESH</b><span>ONE FOR THE BOOKS</span></div>
        </div>
        <div className="journal-cloud journal-cloud-one" aria-hidden="true" /><div className="journal-cloud journal-cloud-two" aria-hidden="true" />
        <svg className="journal-hills" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true"><path className="journal-hill-back" d="M0 118 20 113 45 119C230 70 282 112 421 91 590 54 662 118 819 88 977 54 1043 119 1180 81 1271 58 1370 95 1440 76V160H0Z" /><path className="journal-hill-front" d="M0 139 30 136C220 109 291 144 472 123 666 104 721 137 906 116 1070 91 1192 146 1440 112V160H0Z" /></svg>
      </section>
      <div className="journal-stats" aria-label="Sam’s demo passport statistics">
        <p><b>{sam.visitedCount}</b><span>countries wandered</span></p><span aria-hidden="true">✳</span><p><b>{sam.stampedCountriesCount}</b><span>countries stamped</span></p><span aria-hidden="true">✳</span><p><b>{sam.continentsCount}</b><span>continents explored</span></p><small>SAM’S DEMO PASSPORT</small>
      </div>
    </div>
    <section className="journal-feature" aria-labelledby="passport-title">
      <div className="journal-section-heading"><p className="journal-eyebrow">A keepsake, not a camera roll</p><h2 id="passport-title">Keep the stamps<br /><em>you can’t get back.</em></h2><p className="journal-support">Real ink. Little stories. All the places that stayed with you.</p></div>
      <div className="journal-passport-stage"><LandingPassport /></div>
      <Link prefetch={false} className="journal-text-link" href="/@demo">Explore Sam’s passport <ArrowUpRight size={16} /></Link>
    </section>
    <section className="journal-atlas" aria-labelledby="atlas-title">
      <div><p className="journal-eyebrow">Every dot has a story</p><h2 id="atlas-title">A few stops.<br /><em>A thousand stories.</em></h2><p className="journal-support">Keep the little journeys between the places you love.</p></div>
      <figure className="journal-route-sheet"><img className="theme-day" src="/assets/v4/cache-v1/atlas-day.webp" alt="Paper map tracing Lisbon, Marrakesh, Istanbul and Mumbai" width="900" height="400" loading="lazy" /><img className="theme-night" src="/assets/v4/cache-v1/atlas-night.webp" alt="Moonlit paper map tracing Lisbon, Marrakesh, Istanbul and Mumbai" width="900" height="400" loading="lazy" /><figcaption>LISBON → MARRAKESH → ISTANBUL → MUMBAI</figcaption></figure>
    </section>
    <div className="journal-showcases">
      <section className="journal-upload" aria-labelledby="upload-title"><p className="journal-eyebrow">The ink is the keepsake</p><h2 id="upload-title">Every border,<br /><em>beautifully kept.</em></h2><p className="journal-support">A little crop. A little care. Your stamp, without the private bits.</p>
        <div className="journal-phone"><div className="journal-phone-bar"><span className="wordmark">Travel Memories</span><span aria-hidden="true">● ● ●</span></div><div className="journal-stamp-photo"><img src="/assets/samples/japan-entry-real.webp" alt="Cropped real Japanese immigration stamp" width="420" height="270" loading="lazy" /></div><div className="journal-saved"><span aria-hidden="true">✓</span> Real ink · Japan</div><img className="journal-loose-stamp" src="/assets/stamps/05-iceland.svg" alt="Illustrated Iceland travel stamp" width="130" height="115" loading="lazy" /></div>
        <Link prefetch={false} className="journal-text-link" href="/onboarding">Keep your first stamp <ArrowUpRight size={16} /></Link>
      </section>
      <section className="journal-class" aria-labelledby="class-title"><p className="journal-eyebrow">A passport with personality</p><h2 id="class-title">Your kind<br /><em>of going places.</em></h2><p className="journal-support">Meet your traveller type, then share a little of your world.</p><div className="journal-reveal"><LandingClassReveal profile={DEMO_SAM_DATA.profile} score={sam} /></div><Link prefetch={false} className="journal-text-link" href="/classes">Meet all 12 traveller types <ArrowUpRight size={16} /></Link></section>
    </div>
    <section className="journal-compare" aria-labelledby="compare-title"><div><p className="journal-eyebrow">Better with a travel friend</p><h2 id="compare-title">Different journeys.<br /><em>Same wide world.</em></h2><p className="journal-support">Find the places you share, and the ones still on your list.</p><Link prefetch={false} className="journal-button" href="/compare">Compare with a friend <ArrowUpRight size={17} /></Link></div>
      <div className="journal-compare-cards">{[{ data: DEMO_SAM_DATA, score: sam }, { data: DEMO_MAYA_DATA, score: maya }].map(({ data, score }) => <Link prefetch={false} href={`/@${data.profile.username}`} key={data.profile.username} className="journal-friend-card"><img className="paper-cutout" src={score.travellerClass.mascotAsset} alt="" width="105" height="105" loading="lazy" /><h3>{data.profile.displayName.split(" ")[0]}</h3><p>{score.travellerClass.name}</p><b className="lining-tabular">{score.visitedCount}<small> countries</small></b><span className="font-mono-code">{score.total.toLocaleString("en-US")} PTS</span></Link>)}</div>
    </section>
    <section className="journal-finale" aria-labelledby="finale-title"><p className="journal-eyebrow">Your next chapter</p><h2 id="finale-title">The world leaves a mark.<br /><em>Keep yours.</em></h2><p className="journal-support">Start with one stamp. See where it takes you.</p><Link prefetch={false} className="journal-button" href="/onboarding">Create my passport <ArrowUpRight size={17} /></Link></section>
  </main></LandingAuthGate>;
}
