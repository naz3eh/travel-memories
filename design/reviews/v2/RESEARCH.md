# Travel Memories — Phase 0 research

_Compiled 30 Nov 2026; section 7 added for V2. Sections 1–4 are the finished research sections, unchanged apart from their headings. Sections 5–6 are the recommended MVP scope and how the research changed the plan._

**Contents:** [Summary](#summary) · [1. Competitors](#1-competitors) · [2. Demand signals](#2-demand-signals) · [3. Flight import](#3-flight-import) · [4. Domain](#4-domain) · [5. Recommended MVP scope](#5-recommended-mvp-scope) · [6. How the research changed the plan](#6-how-the-research-changed-the-plan) · [7. Traveller Score and Traveller Class](#7-traveller-score-and-traveller-class) · [8. Decisions for Nazeeh](#8-decisions-for-nazeeh)

## Summary
- **Our wedge is a public album of photos of your *real* immigration stamps.** Stamp Hunt and Mapsake can scan real stamps, but both keep them private and Apple-only. Collectors currently hand-build websites to show theirs (ajin.im, jankrogh.com, passportparty.ch).
- **Generated "digital passport" stamps are crowded.** Stampie (@username web passport, iOS, Android and web, 1,000+ stamps) is the closest threat. Wanderpass, Voyeza, Camzo, travelpa.ge and TripProf Atlas also have shareable profiles. Generated stamps are table stakes, not the differentiator.
- **Timing is ideal.** The EU's EES fully replaced Schengen stamping on 10 Apr 2026, and US CBP stopped routine admission stamps on 1 Oct 2026. The press already frames this as a loss. That is the launch story.
- **Trust is the competitive gap.** The top complaints about Been, Visited and Skratch are paywalls added later and lost data. App in the Air shut down with no refunds for lifetime buyers, and POAP is winding down. A fair free tier plus full export answers both.
- **Flighty has no API.** "Import from Flighty" means uploading its CSV export. Flighty, OpenFlights and myFlightradar24 files already contain full routes, so the MVP needs no paid flight-data API.
- **travelmemories.com is taken** (parked since 2001, probably buyable). travelmemories.co and passportalbum.com are available. Use `travelmemories.example` until Nazeeh decides.

## 1. Competitors

Checked 30 Nov 2026 from each product's own site, help pages and store listings, plus third-party reviews. Prices are US unless noted. Many 2026 comparison pages are written by competing apps, so treat their claims about rivals as a guide, not proof.

### Summary
- **Real stamps from your own passport, in a public album, are still unclaimed.** Two iOS apps can now scan real ink stamps (Stamp Hunt, Mapsake). Both keep the scans private on the device, with no public profile and no collector community.
- **Generated "digital passport" stamps are a crowded field in 2026.** Stampie, Stamp, PASSPORT, Travori, JourneyStamp, Voyeza, Carreh Atlas, Maveon, Camzo and Stamped all offer them. Stampie is the closest overall threat: an @username public web passport, iOS, Android and web, and a lifetime price.
- **POAP is winding down** (announced 3 Aug 2026), so plain-web "proof I was there" collectibles have no incumbent.
- **App in the Air shut down in Oct 2024.** Flighty is iOS-only and has no plans for Android, so a web-first passport that works on any phone is open.
- **Users' top complaint across the incumbents is paywalls added after the fact** (Been, Visited, Skratch). Lock-in and losing data are the next biggest worries (App in the Air, POAP).

### Comparison table

| Product | Alive in 2026? | Platforms | Pricing | Public profile | Shareability | Import / export | Review complaints |
|---|---|---|---|---|---|---|---|
| **Been** (VINCI APPS; a second "been" app by REBR AS) | Yes. 3M+ users, 4.7★ from 11K ratings | iOS, iPad, Mac, Android | Free with ads. Premium $19.99/yr or $4.99/wk, plus a $2.29 unlock | No. You can compare maps with friends in the app | Map image or timeline video to social apps | Sync when signed in. No documented export | "Used to be a $3 one-time charge, now a $25 yearly subscription… money grab." Regions and UN-country tracking moved behind the paywall (Play reviews, Aug 2026) |
| **Visited** (Arriving in High Heels) | Yes. 4.6★ from 14K ratings | iOS, Android | Free with ads. Pro $9.99/mo, $34.99/yr or $59.99 lifetime, plus single unlocks | Shared maps only | Map images | Not documented | 9 price changes in 12 months (Feb 2025: yearly went from $24.99 to $34.99). Half of recent 1–2★ reviews are about ads or the paywall. The company sells travel-history-based targeting to brands |
| **Skratch** (Zero Dawn) | Yes, but has pivoted toward eSIMs and visa checks. 2M+ users | iOS, Android | Free. One-time purchases from $4.99 to $11.99 | No | Map images | No | Forced sign-up and forced updates. City and region features re-monetised |
| **Polarsteps** | Yes, growing. Plus subscription launched Jul 2026 | iOS, Android, web | Free. Plus €8.99/mo or €29.99/yr (US $34.99/yr). Printed Travel Books sold separately | A minimal public profile; trips are private by default | Followers and a live trip-following link | Not a countries tracker. No flight import | iOS only syncs while the app is open. Heavy CPU use on some Android phones. No Plus trial. Books are expensive |
| **Nomads.com** (formerly Nomad List) | Yes. Made free (a $1 sign-up) in Sep 2026, with about 43K paid members at the time | Web | $1 | **Yes: nomads.com/@user**, with trips, flags, trophies and a ranking | Public profile URL | Trip log on the site | Built for nomads, not collectors. No stamps or photos-as-collectibles |
| **Wanderlog** | Yes | iOS, Android, web | Free. Pro about $39.99/yr | No (it is a trip planner); has a "pinboard" of where you've been | Shared itineraries | Gmail booking import (Pro), export to Google Maps (Pro) | Planning tool. Barely does past travel |
| **Flighty** (Passport) | Yes. The benchmark for stats UI | iOS, iPad, Mac, Watch, Vision. **No Android, and no plans for one** | Free. Pro $59.99/yr or $4.99/mo (also weekly, lifetime and family plans) | Friends only; Passport is visible to Flighty Friends | Polished share images and a year-in-review | Imports from email, calendar and TripIt (Pro). **Exports CSV** (Settings → Account Data → Export Your Flights). Free plan keeps only 365 days of history | Apple-only. History older than a year needs Pro |
| **App in the Air** | **Dead.** The app was pulled and servers shut in Oct 2024; data export ended 19 Oct 2024 | – | Had a subscription, and sold "lifetime" plans | – | – | Text-file export by email | Gone with no refunds for lifetime buyers. Its statement cited a "constantly changing and challenging business landscape" after an acquisition. Commentators point to weak monetisation (eSIM leads, ticket sales), retention and virality. Lesson: don't depend on selling lifetime plans to frequent flyers, and always offer export |
| **myFlightradar24** | Yes. Running since 2010 (as Flightdiary) | **Web only, no mobile app** | Free | Shareable logbook | Basic | Imports TripIt, OpenFlights and CSV. Exports CSV | Dated UI. Desktop-first. Adding flights is manual |
| **JetLovers** | Barely. 10 ratings, latest review Jan 2025 | iPhone only | Free | Social feed | Basic | No backup ("Is there going to be a way to backup everything?") | Abandoned feel |
| **OpenFlights** | Alive but lightly maintained (fixes in Sep 2026, hundreds of open issues) | Web | Free, open source | Public profile and map | Public map link | CSV import and export, TripIt import. The de facto interchange format | Old UI. Not mobile |
| **POAP** | **Winding down** (announced 3 Aug 2026, no cutoff date). 7.6M badges from 46K issuers. Archived at everybadge.org | Web / chain | Free for collectors | Wallet-based | High within crypto circles | On-chain | Required crypto and a wallet. Did not survive outside events. Its "Airport Rally" proved interest in travel POAPs |

### Digital immigration stamps / virtual passports (our main differentiator)

**A. Apps that scan or photograph *real* stamps (the closest to our core idea):**

| Product | What it does | Gap we can fill |
|---|---|---|
| **Stamp Hunt** (iOS, solo developer; $2.99 one-time after 10 free stamps) | Scans the ink stamps in your passport. A stamp scanned on location with GPS confirmation earns the "Legendary" tier, and the app also scans boarding passes and reads the passport chip by NFC. Its stated origin: "save passport stamps before more countries stop giving them." | Private and on-device only. Shows a digital stamp, not your photo as the artefact. iOS only, no web, no public profile. Comparison only phone-to-phone |
| **Mapsake** (iOS, iPad, Mac, Watch, TV; entirely free) | "Scan Passport Stamps": photograph a stamp, review the detected country, date and entry/exit direction, and file it into passport books. Imports from Been, Flighty, Tripsy and Polarsteps. Read-only web map | Private by design. The web map is read-only and shows no stamp gallery. Apple-only |
| **Collector hobby sites** (e.g. ajin.im "Passport Stamp Archive": 210 stamps, 133 places, "35 retiring 2026"; jankrogh.com; passportparty.ch; Wikimedia Commons) | Hand-built galleries of real stamps | Proves collectors want to show stamps publicly, and that they currently build their own websites to do it |

**B. Generated or illustrated stamp passports (the aesthetic is crowded):**

| Product | Platforms / price | Notes |
|---|---|---|
| **Stampie** | iOS, Android, **web**. Pro $6.99/mo, $29.99/yr or $59.99 lifetime | **The strongest overlap.** @username web passport, 1,000+ curated stamps, journal, sells gift cards. No real-stamp photos |
| **Stamp** (usestamp.app) | iOS. Pro $19.99/yr | Finds countries automatically from photo GPS. Hand-painted postmarks. Voice postcards |
| **PASSPORT** (meetpassport.app) | iOS (has a special iPhone Duo fold mode). Free, paid "Atelier" covers | Leather-bound book UI with page turns. Has a "Parks Passport" and a planned "Flight Log" book. No account or web |
| **Travori** | iOS, Android. Free | Tap-to-stamp at landmarks, share cards |
| **JourneyStamp** | Not checked | Photo-based Memory → Journey → Stamp |
| **Voyeza** | Not checked | "Your passport is your profile": a social feed that stamps countries automatically |
| **Carreh Atlas** | iOS, Android. Free, Premium €59.99/yr | Stamps and badges inside a broader travel app |
| **Maveon Journey Passport** | Not checked | Passport-book UI with tiers |
| **Camzo** | Not checked | Turns photos into postage stamps, public @username profile |
| **Stamped, Stample, Passport Stamps, Travel Stamps, Flown** | Small Product Hunt launches (0–5 upvotes) | GPS-verified stamps, gamification, iCloud-only maps. Low traction |

**Government "digital stamp" apps** (EU Travel to Europe / EES pre-registration, Malaysia MyNIISe) are border-control tools, not collectibles. They matter as the reason physical stamps are disappearing. The demand-signals section covers that.

### What this means for Travel Memories
1. **Lead with real stamps, publicly.** Every rival either generates its own art or keeps scans private. A public @username album of photos of your *actual* immigration stamps (entry/exit, port, date, passport book), with crop and stamp detection like Mapsake's, is unique.
2. **Generated stamps are table stakes.** Ship them as a fallback, but don't compete with Stampie's 1,000-stamp catalogue at MVP.
3. **Be web-first and work on any phone.** Flighty, Stamp Hunt, Mapsake and PASSPORT are Apple-only, and myFlightradar24 and OpenFlights are desktop-era.
4. **Make "Memories" POAP's successor.** No crypto, with the airport-rally idea from POAP.
5. **Trust as a feature:** a fair free tier (unlimited countries), no paywalls added later, ads-free, and full export (CSV/JSON). This answers the Been, Visited and App in the Air complaints.
6. **Import from day one:** Flighty CSV, OpenFlights CSV and myFlightradar24 CSV.

### Key sources
been: apps.apple.com/us/app/been/id680148327, Play reviews · Visited: visitedapp.com/premium-features, appslupa.com · Skratch: skratch.world, apppricer.com/app/1457438876 · Polarsteps: polarsteps.com/news (Plus launch), support.polarsteps.com · Nomads.com: levels.io/nomads-com-free-after-a-decade · Wanderlog: tripnoted.com/guides/wanderlog-free-vs-pro · Flighty: flighty.com/passport, flighty.com/pricing, flighty.com/help/supported-platforms, tripstow.com/blog/how-to-export-flighty-flights · App in the Air: heise.de (30 Sep 2024), guzhikov.substack.com · myFR24: my.flightradar24.com/about/faq · OpenFlights: openflights.org/help/csv.php, orbitflights.app/alternatives/openflights · POAP: theblock.co (3 Aug 2026), everybadge.org · Stamp Hunt: stamphunt.app, rafacst.me/en-US/projects/stamp-hunt · Mapsake: mapsake.app/scan-passport-stamps, mapsake.app/pricing · Stampie: stampie.app, stampie.app/pro · Stamp: usestamp.app/alternatives/stampie · PASSPORT: meetpassport.app · Travori: travori.app · JourneyStamp: journeystamp.app · Voyeza: voyeza.com · Carreh: carreh.com/atlas · Maveon: maveon.co/passport · Camzo: camzo.app/features · Stamp archive: ajin.im/is/building/stamps

## 2. Demand signals

_Researched 2026-11-30. Each excerpt is quoted or closely paraphrased from the linked page._

### TL;DR
- **Physical stamps are going away fast in 2025–26.** The EU's Entry/Exit System replaced stamping in 29 countries on **10 Apr 2026**, and **US CBP stopped routine admission stamps on 1 Oct 2026**. Mainstream press (BBC, The Times, Condé Nast Traveler, The Star, the Australian Passport Office) frames this as a loss for travellers. This is the strongest marketing hook we have.
- **Travellers already look for a replacement for stamps, a tracker with shareable badges, and a way to show their personal map.** The Reddit threads below include explicit requests and existing workarounds; X posts show people sharing counts, praising Flighty's passport design, and collecting stamps. These are qualitative signals, not conversion or willingness-to-pay data for our app.
- **The field is crowded.** Stamp Hunt and Mapsake already scan real stamps into private collections; Stampie and Passport Pages show the appeal of a shareable profile. A public-by-choice gallery of *authentic* stamps is the combination to test, not a claim that no competitor can do it.
- **The country-counter category makes money.** Been (VINCI Apps) is estimated at about $37k–112k a month in revenue from about 69k downloads a month. Its 1–2★ reviews complain about subscription traps and lost data, which gives us an opening on trust and portability.

---

### 1. Countries that no longer stamp passports (marketing angle)

| Place | Since | What replaced the stamp | Source |
|---|---|---|---|
| **Schengen area: 29 countries** (AT, BE, BG, HR, CZ, DK, EE, FI, FR, DE, GR, HU, IS, IT, LV, LI, LT, LU, MT, NL, NO, PL, PT, RO, SK, SI, ES, SE, CH) | Rollout began 12 Oct 2025; **fully live 10 Apr 2026** | EES biometric record (face and fingerprints) for eligible short-stay non-EU travellers | [EU Home Affairs](https://home-affairs.ec.europa.eu/news/entryexit-system-will-become-fully-operational-10-april-2026-2026-03-30_en), [EES FAQ](https://travel-europe.europa.eu/en/ees/faq): "passport stamping will no longer exist once the EES is operational" |
| **United States** (arrivals) | Announced **1 Oct 2026** | Electronic I-94 | [CBP bulletin](https://www.cbp.gov/document/bulletins/us-admission-stamp-elimination-during-primary-processing), [Condé Nast Traveler](https://www.cntraveler.com/story/your-next-us-passport-stamp-might-be-your-last): "cease the routine use of admission stamps during primary processing" |
| **United Kingdom** | Gradual; e-gates never stamp, and ETA pushes more visitors to e-gates | Digital status / ETA | [GOV.UK](https://www.gov.uk/government/publications/getting-through-the-uk-border-faster/faster-travel-through-the-uk-border), [Stamp Hunt UK](https://stamphunt.app/passport-stamps/united-kingdom/) |
| **Australia** | 2012 (stamp still given on request) | Electronic movement record | [Australian Passport Office, 17 Nov 2026](https://www.passports.gov.au/news/passport-stamps-more-ink-page) |
| **Singapore** | Exit stamps ended 22 Apr 2019; entry stamps ended 11 Mar 2022 | Emailed e-Pass | [ICA](https://ask.gov.sg/ica/questions/clos83fvv01l95k0wfegjs9og) |
| **Argentina** | 25 Apr 2022 (air and sea) | Emailed / downloadable transit record | [Argentina.gob.ar](https://www.argentina.gob.ar/noticias/migraciones-eliminara-los-sellos-en-los-pasaportes-en-los-tramites-de-ingreso-y-salida-al), [Visit Argentina](https://www.argentina.travel/en/news/coming-to-argentina-is-now-easier-and-faster) |
| **Peru** | 29 May 2023 (international airports) | Virtual Andean Migration Card (TAM Virtual) | [Migraciones resolution 0119-2023](https://www.gob.pe/institucion/migraciones/normas-legales/4261942-0119-2023-migraciones), [press release](https://www.gob.pe/institucion/migraciones/noticias/768319-peru-elimina-el-sellado-de-pasaportes-en-el-control-migratorio-de-los-vuelos-internacionales) |
| **Hong Kong, Macau, Israel** | Several years ago | Paper landing slip | [Wikipedia: Passport stamp](https://en.wikipedia.org/wiki/Passport_stamp) |
| **South Korea, New Zealand** | Cited by Argentina in 2022 as countries that already don't stamp | Electronic record | [Argentina.gob.ar](https://www.argentina.gob.ar/noticias/migraciones-eliminara-los-sellos-en-los-pasaportes-en-los-tramites-de-ingreso-y-salida-al) |
| **Canada, Japan** | No stamp at kiosks / e-gates (Japan stamps on request) | Electronic record | [Stamp Hunt country table](https://stamphunt.app/passport-stamps/) |
| **Mexico** | Being phased out; FMM retired and e-gates at the main airports | Receipt / digital record | [Stamp Hunt country table](https://stamphunt.app/passport-stamps/) |
| **Malaysia** | Partial; NIISe e-gates, national rollout planned for 2027 | QR e-gates | [The Star, 26 Nov 2026](https://www.thestar.com.my/news/true-or-not/2026/11/26/quickcheck-did-some-countries-stop-stamping-passports) |
| **Still stamping** (useful for "where to still get one" content) | — | Cyprus, Ireland, Thailand, Brazil (not always) | [VisaRunGuide](https://visarunguide.org/passport-stamps/), [Stamp Hunt](https://stamphunt.app/passport-stamps/) |

The fullest per-country dataset (101 countries, with sources) is [Nomadic Map](https://www.nomadicmap.com/blog/countries-that-still-stamp-passports). We could use it later for an in-app "does this country still stamp?" badge.

**Press that already frames this as a loss (good for marketing copy):**
- BBC Travel, "Why passport stamps may be a thing of the past" (Dec 2025): *"I'll genuinely miss passport stamps… they're little memory markers of places visited."* [link](https://www.bbc.com/travel/article/20251218-the-end-of-a-time-honoured-travel-tradition)
- The Sunday Times, "Passport stamps are a map of my life in travel. I'll miss them" (Oct 2025): *"It's a diary entry for those of us who never bother to write one."* [link](https://www.thetimes.com/travel/inspiration/comment-inspiration/ees-passport-stamps-border-crossing-sf66xl98c)
- Condé Nast Traveler (Oct 2026): *"For travelers who treat their passports as unofficial scrapbooks, few souvenirs are as satisfying as a fresh immigration stamp."* [link](https://www.cntraveler.com/story/your-next-us-passport-stamp-might-be-your-last)
- Australian Passport Office (Nov 2026): *"passport stamps were part of the adventure… reminders of holidays, family reunions and journeys."* [link](https://www.passports.gov.au/news/passport-stamps-more-ink-page)
- The Star (Nov 2026): *"your passport feels way emptier than it should be."* [link](https://www.thestar.com.my/news/true-or-not/2026/11/26/quickcheck-did-some-countries-stop-stamping-passports)
- TheSmartLocal (Oct 2025): *"one of the tiny joys of travelling has always been getting a passport stamp… almost like a badge of honour."* [link](https://thesmartlocal.com/read/passport-stamps-disappearing/)

**Suggested angle:** *"Your passport stopped keeping score. We didn't."* Lead with the EES and US dates and the "last stamps ever" countdown, and pitch real-stamp uploads as preserving an endangered artefact.

---

### 2. Builders shipping this exact idea (Show HN, Product Hunt, Indie Hackers)
These show that founders keep arriving at the same product. Each one is also a competitor to hand to the competitors session.
- **Stamped** (Show HN): *"Remember the old days where our passport is full with stamps… it gets less common now and I feels like we are missing out."* The top reply asks for back-dating old trips and a web app. [HN](https://news.ycombinator.com/item?id=46899057)
- **Stamp Hunt** (iOS): *"I wanted a place to save passport stamps before more countries stop giving them."* It scans real ink stamps, has a tier system and is private with no profile. [site](https://stamphunt.app/), [origin](https://rafacst.me/en-US/projects/stamp-hunt/)
- **Mapsake** (Apple platforms): *"Scan your paper passport and Mapsake reads the stamps into collectible books and a stamp wall."* A close substitute for private preservation; its passport page advertises shareable visual exports, not a persistent public stamp gallery. [Passport feature](https://mapsake.app/passport)
- **Wanderpass**: a collectible passport plus a shareable @handle profile, as a PWA. It uses generated stamps only. [site](https://www.wanderpass.app/)
- **Voyeza**: *"Your passport is your profile."* Generated stamps plus a social feed. [site](https://voyeza.com/)
- **Passport Stamps** (Product Hunt): illustrated stamps, private, iCloud, one-time $4.99. [PH](https://hunted.space/product/passport-stamps)
- **Travel Stamps: Trip Planner** (Product Hunt): *"every trip was spread across multiple apps."* [PH](https://hunted.space/product/travel-stamps-trip-planner)
- **Flown** (Product Hunt, 2026): a flight map plus passport stamps. [PH](https://www.producthunt.com/products/flown)
- **MileAway** (Show HN and Indie Hackers): a social country tracker with public profile links. [HN](https://news.ycombinator.com/item?id=44573499), [IH](https://www.indiehackers.com/post/launched-mileaway-v2-maps-your-trips-from-photos-b21d390156)
- **bokenmap** (Show HN 2024): *"I wanted a page on the internet that shows the countries/cities I have been to."* Commenters ask for longevity, export and public/private toggles: *"In 40 years will I be able to look back…?"* [HN](https://news.ycombinator.com/item?id=39986764)
- **Trvlrr** (Show HN, Oct 2026): *"My trips were scattered across a spreadsheet, airline apps, old inboxes and a photo library."* [HN](https://news.ycombinator.com/item?id=50268115)
- **Passport Stamp Archive** (Show HN): *"Passport Stamp Archive, browse real border stamps from around the world".* A public reference gallery and map of authentic stamps, not a personal travel profile. [HN](https://news.ycombinator.com/item?id=48606908) · [archive](https://ajin.im/is/building/stamps/)
- **Placemark** (Show HN): *“I always wanted to paint the world map with my travels.”* The maker points to the satisfaction of filling in the map. [HN](https://news.ycombinator.com/item?id=44549920)
- **Visited by Humbo** (Product Hunt): *“only thing I'd suggest as a must is implement Google Maps timeline importing.”* A commenter wants to populate a shareable trip map without manual entry. [Launch and comments mirror](https://hunted.space/product/humbo/launches/visited-by-humbo)
- **travelpa.ge** (Product Hunt): *“Turn your passport stamps into an interactive map”.* The launch pitch describes scratching off visited countries and sharing stats and photos on a public page; it does not describe uploading actual stamp scans. [Launch mirror](https://hunted.space/dashboard/travelpa-ge/launches/travelpa-ge) · [current site](https://travelpa.ge/)
- **My Flight Routes** (Indie Hackers): *“I love traveling, and for a long time I wanted a very simple way to track flights and visualize them on a map.”* The maker cites mandatory accounts and too many fields as friction. [Indie Hackers launch](https://www.indiehackers.com/product/my-flight-routes) · [app](https://myflightroutes.com/)
- **MileAway v2** (Indie Hackers): *“I travel a lot and always wanted a dead-simple way to track where I’ve been without spreadsheets or checklists.”* The maker says photo-based backfilling gets positive feedback and organic installs convert better than paid ads; no numbers are disclosed. [Indie Hackers post](https://www.indiehackers.com/post/launched-mileaway-v2-maps-your-trips-from-photos-b21d390156)

### 3. Flighty Passport: proof that a shareable "passport" drives growth
- The Flighty founder on the Launched podcast says Passport was a surprise hit: *"it has to be something that's so cool that when you show someone else or when you post it online, you don't feel guilty about that."* [Launched #79](https://launchedfm.com/episode/79-flighty-ryan-jones)
- The X design teardown below singles out the passport visualisation and its image sharing.
- Flighty runs a Year-in-Review Passport sharing campaign every year and rewards users who tag the brand. [Threads](https://www.threads.com/@flightyapp/post/DDr_G7UP6g1)
- A FlyerTalk power user asks for more passport map views and stats. [FlyerTalk](https://www.flyertalk.com/forum/travel-tools/1892347-flighty-new-flight-tracking-app-ios-22.html)
- The gap: Flighty's passport covers flights only (no land crossings, no real stamps), is iOS-only, and friends can only see it inside the app; there is no public web URL.

### 4. 1–3★ reviews of competitors (pain points we can solve)
- **Been** (Play Store): *"never tells you you need an account… next time you open the app everything is gone"*. Another reviewer: *"paid for… lifetime subscription… there is no data available and asking to subscribe again. I see this as scam."* [Play](https://play.google.com/store/apps/details?hl=en_US&id=visited.countries.tracker.been.places.map). The App Store version charges from $4.99 a week, and 9% of recent reviews mention billing. [appslupa](https://appslupa.com/app/been/id680148327). On the App Store, a "Feel Scammed" review complains about a paid lifetime plan. [App Store](https://apps.apple.com/us/app/been-track-visited-countries/id1659477938?platform=iphone&see-all=reviews)
- **Skratch** (Play, Aug 2026): *"suddenly when I try to log in, it says my user doesn't exist… All my data is gone."* Another reviewer wants photos for each place, not just each country. [Play](https://play.google.com/store/apps/details?hl=en_GB&id=world.skratch.app)
- **Visited**: users must opt in to promotional emails or texts to use the app (*"Ads Required"*), and reviewers call it buggy. [justuseapp](https://justuseapp.com/en/app/846983349/visited-map-where-i-ve-been/reviews)
- **Polarsteps**: *"automatically decides to add mystery flights and teleportations to your route that you can't edit"* and *"Can't edit dates."* [justuseapp](https://justuseapp.com/en/app/947925763/polarsteps/reviews), [App Store](https://apps.apple.com/us/app/polarsteps/id947925763?see-all=reviews)
- **App in the Air** shut down in Oct 2024; data export closed on 19 Oct. That is a cautionary tale for users, so promise export and no lock-in. [heise](https://www.heise.de/en/news/App-in-the-Air-says-goodbye-recommends-the-competition-9957708.html)

### 5. Stamp-collecting behaviour (the collector niche)
- Cruise forums are full of people hunting down customs offices to get *"souvenir"* or *"vanity"* stamps because ports no longer stamp. This shows how much people want the artefact. [Cruise Critic 1](https://boards.cruisecritic.com/topic/1637494-stamp-passports-at-port/), [2](https://boards.cruisecritic.com/topic/1925122-passport-stamps-in-port/), [3](https://boards.cruisecritic.com/topic/2699832-st-maarten-passport-stamps/)
- A travel blogger met an immigration officer who keeps a phone gallery of interesting passport stamps. [Travel On The Dollar](https://travelonthedollar.com/2016/10/23/meeting-the-stamp-collector-immigration-officer/)
- Condé Nast Traveler editors' favourite stamps (Seychelles coco-de-mer, Czechoslovakia) show that stamps work as story objects. [CNT](https://www.cntraveler.com/gallery/our-favorite-passport-stamps-and-why-we-love-them)
- A comparison of 12 tracker apps found only 3 with a real public profile page (TripProf Atlas, Stampie, Polarsteps). [TripProf](https://tripprof.com/en/blog/best-app-track-countries-visited-2026/)

### 6. Market size proxies
- Been (VINCI Apps, iOS): about 69k downloads a month, estimated $37k–112k a month in revenue, 4.7★ from 11k ratings. [Peekly](https://peekly.app/apps/27e503b3-2c11-475e-b511-bcc504a21ec1)
- Been: track visited countries (Android clone): 1M+ installs, estimated $16k a month. [Peekly](https://peekly.app/apps/4dcfb83a-5e18-46be-9bcf-226234001f0e)
- Polarsteps: 196k Play Store reviews. [Play](https://play.google.com/store/apps/details?hl=en&id=com.polarsteps)

### 7. Reddit

These are verbatim excerpts from posts, not summaries. Original permalinks are linked; the post text was checked against archived Reddit records where the live view presented a human-verification challenge.

| Post | Verbatim excerpt | Signal |
|---|---|---|
| r/travel — [Alternative ideas to passport stamps?](https://www.reddit.com/r/travel/comments/1u3lc0q/alternative_ideas_to_passport_stamps/) | “Takes the fun out of looking years down the line and seeing all the places you visited. I’m looking for an alternative collection to the stamps.” | Explicit search for a substitute for the physical ritual. |
| r/travel — [Travel mobile app for country, city and POI tracking](https://www.reddit.com/r/travel/comments/1t5e0if/travel_mobile_app_for_country_city_and_poi/) | “Receive some kind of badge as proof of doing so” / “Ability to share those badges” | Explicit request for visited-place logging, proof badges and sharing. |
| r/travel — [Do you track how many states/countries/places you've visited?](https://www.reddit.com/r/travel/comments/1wls6gn/do_you_track_how_many_statescountriesplaces_youve/) | “I was curious do you people keep track of how many places/cities you have visited in your life and how many more there are in your bucket list? Also is there any app which can help me do the same?” | Direct request for an app that tracks progress. |
| r/digitalnomad — [Passport stamps are slowly becoming a thing of the past](https://www.reddit.com/r/digitalnomad/comments/1v7o7ez/passport_stamps_are_slowly_becoming_a_thing_of/) | “I've been nomading since 2013 and it was one of the coolest things you can collect as a souvenir. Now half the time you just scan your face, walk through a gate, and that’s it.” | Firsthand account of the lost souvenir. |
| r/flighty — [My all time passport](https://www.reddit.com/r/flighty/comments/1xu4ma7/my_all_time_passport/) | “All my flights since 2009 are in flighty now, pretty impressive to see all the places I’ve been to on the map.” | Lifetime backfill pays off in a visual record people share. |
| r/flighty — [Sharing a sister’s Flighty Passport](https://www.reddit.com/r/flighty/comments/1xxijk1/with_the_new_friends_passport_update_i_can_now/) | “With the new friends passport update I can now show y’all my sister’s Flighty passport” | The post title describes the actual sharing behaviour. |
| r/PassportPorn — [My passport is FULL ! Here are my stamps](https://www.reddit.com/r/PassportPorn/comments/1wvi1u2/my_passport_is_full_here_are_my_stamps/) | “My passport is FULL ! Here are my stamps” | The title and page-by-page inventory show a collector already doing the work of exhibiting the physical artefacts. |
| r/PassportPorn — [Passport Pages idea and prototype](https://www.reddit.com/r/PassportPorn/comments/1mua8nr/inspired_by_the_pages_of_passports_built_a_travel/) | “What started as a personal project to organize my own travels has turned into something I think others might actually find useful as well.” | Near-match builder post: trip timeline, map, stats and profile links; no real-stamp upload mentioned. |
| r/AppIdeas — [Yoink Adventures (elevator pitch)](https://www.reddit.com/r/AppIdeas/comments/1up9of4/yoink_adventures_elevator_pitch/) | “You pick what you collect, log your visits with photos, and it tracks your progress — like, 'you're 18 of 63.'” | Adjacent idea for the place/date/photo collectible and progress counter; builder evidence, not a customer request. |

### 8. X/Twitter

Public post links; excerpts checked against X's public post data. The platform's logged-out search was gated, so the examples below are not a representative search sample.

| Post | Verbatim excerpt | Signal |
|---|---|---|
| [@DenisJeliazkov on Flighty Passport](https://x.com/DenisJeliazkov/status/1902027344673743094) | “It actually feels like flipping through a real passport, but with data visualization built in.” | A user singles out the passport metaphor as part of the appeal. |
| [@Greg12499704 replying about Flighty](https://x.com/Greg12499704/status/1902189789794943204) | “The premium prompts make it too annoying for me to use. Just charge a nominal amount once, help me set up auto-import more easily (failed several times for me), and leave me alone.” | Counterpoint: pricing prompts and setup friction can undo the appeal. |
| [@satofishi tracking countries and flights](https://x.com/satofishi/status/2078381119830118714) | “The United Republic of Tanzania is the 151st (of 249) country/territory I have visited, or the 118th (of 194) if only counting independent sovereign states.” | A traveller shares counts unprompted and uses two counting rules; explain what a percentage includes. |
| [@TravelStamps asking about collecting](https://x.com/TravelStamps/status/714623445288493056) | “What's the next stamp you'll try to get?!” | Older hobbyist evidence of deliberately seeking the physical collectible, not demand for an app. |
| [@Nouvelles56 sharing an immigration stamp page](https://x.com/Nouvelles56/status/802455502001029120) | “1ページに10個スタンプ押されたの初めて。” (Translation: “It's the first time I've had ten stamps on one page.”) | An older example of the stamp page itself being the story people share. |
| [@mapsakeapp announcing an update](https://x.com/mapsakeapp/status/2114300188911440023) | “Set your next travel goal, remember what you loved about a place, and keep the routes and stops along the way.” | Competitor positioning, not user demand: goals, memories and routes already appear together. |

**Source access and coverage.** Reddit's `search.json` returned HTTP 403; logged-out Chrome showed “Prove your humanity” on new Reddit and redirected old Reddit search to login. PullPush and Arctic Shift returned usable archives, but some searches timed out (Arctic Shift HTTP 422); no strong matches were verified for r/solotravel, r/SomebodyMakeThis or r/stamps, so r/PassportPorn supplies the specialist collector examples. X search redirected logged-out Chrome and Jina Reader to X login; Google/Bing did not yield useful direct results for the searched phrases, nitter.net was offline, XCancel reported suspension, and nitter.poast.org did not resolve. Individual X permalinks and X's syndication endpoint worked. HN and Algolia worked directly. Direct Product Hunt and Indie Hackers fetches returned HTTP 403 (“Just a moment…”); Product Hunt launch/comments mirrors and indexed Indie Hackers page text supplied the excerpts.

### How this should change the plan
1. **Lead with a public-by-choice album of actual immigration stamps.** Test whether collectors will upload and share cropped stamp images; preview exactly what will be public and never require sharing the full passport page. Generated stamps fill the gaps where ink no longer exists, but label them clearly so they don't stand in for official records.
2. **Allow back-dating and manual entry from day one.** The HN feedback on Stamped is explicit that GPS-only "proof" puts people off. Offer optional proof tiers (a Stamp Hunt idea) as a badge, never as a gate.
3. **Make trust a selling point:** free export (JSON/CSV), no paywall on your own data, no forced marketing opt-in. Each of these answers a top complaint about Been, Skratch or Visited, and App in the Air's shutdown.
4. **Build marketing on the stamp-ending dates:** EES on 10 Apr 2026, the US on 1 Oct 2026, plus a "countries that still stamp" page as SEO and link bait. Nomadic Map and Stamp Hunt already rank for this, so we need a better, interactive version.
5. **Treat the Flighty Passport aesthetic as the bar.** Shareable images are the growth loop, so build OG images and a year-in-review from the MVP.

## 3. Flight import

Checked 30 Nov 2026. Sources are linked inline. Where a fact comes from a third party rather than the vendor, the source is named.

### 1. Flighty has no public API (confirmed)

- Flighty publishes no API, developer programme or webhooks. Its [help centre](https://flighty.com/help/importing-flights) has no developer section. The only lead is "API" listed under [business@flightyapp.com](https://flighty.com/business), as an enquiry for business deals, not a self-serve API.
- There are unofficial routes, but none we can build on:
  - [unofficial-flighty-ts](https://github.com/martinamps/unofficial-flighty-ts) uses Flighty's private protobuf sync API (`api.flightyapp.com`). It needs the user's session JWT and an app-build JWT taken from the Mac app.
  - [flighty-mcp](https://github.com/swiftyspiffy/flighty-mcp) reads the Mac app's local SQLite database.
  - Both break whenever Flighty changes and probably breach its ToS. **Do not use them in the product.**
- Flighty gets its data from FlightAware Firehose, a paid feed ([FlightAware blog, 2021](https://flightbyte.dev/flighty-api)).
- **Conclusion:** importing a Flighty CSV upload is the only legitimate "Flighty first" path.

### 2. Flighty CSV export: exact format

**Where it is:** Flighty → Profile → Settings → Manage → **Account Data → Export Your Flights**. This produces one CSV, e.g. `FlightyExport-2026-10-20.csv`, and needs the iOS/Mac app. Flighty does not document the export itself; the format below was reverse-engineered by [flighty-web-viewer](https://github.com/SSARCandy/flighty-web-viewer), [myflightpath.club](https://myflightpath.club/docs/import/flighty), [flew.world](https://flew.world/blog/export-flight-history) and [tripstow](https://tripstow.com/blog/how-to-export-flighty-flights). The menu location has moved between versions.

**Basic shape:**
- Comma-separated, with a header row.
- Timestamps are `YYYY-MM-DDTHH:MM` with **no timezone**, in each airport's local time.
- Airlines use **ICAO** codes (`BAW`, `UAL`); airports use **IATA** codes.

**Columns, in order:**

| # | Column | Example / values |
|---|---|---|
| 1 | `Date` | `2023-09-29` |
| 2 | `Airline` | ICAO code, `CPA` |
| 3 | `Flight` | digits only, `471` (may be blank) |
| 4 | `From` | IATA, `TPE` |
| 5 | `To` | IATA, `HKG` (scheduled destination) |
| 6–9 | `Dep Terminal`, `Dep Gate`, `Arr Terminal`, `Arr Gate` | `1`, `B6` |
| 10 | `Canceled` | `true`/`false` |
| 11 | `Diverted To` | IATA where it actually landed |
| 12–19 | `Gate Departure (Scheduled)`, `Gate Departure (Actual)`, `Take off (Scheduled)`, `Take off (Actual)`, `Landing (Scheduled)`, `Landing (Actual)`, `Gate Arrival (Scheduled)`, `Gate Arrival (Actual)` | `2023-09-29T15:55` |
| 20 | `Aircraft Type Name` | `Boeing 787-9` |
| 21 | `Tail Number` | `B-HNL` |
| 22 | `PNR` | booking reference. **Personal data: drop it at import.** |
| 23 | `Seat` | `40K` |
| 24 | `Seat Type` | `WINDOW` / `AISLE` / `MIDDLE` |
| 25 | `Cabin Class` | `ECONOMY`, … |
| 26 | `Flight Reason` | `LEISURE`, … |
| 27 | `Notes` | free text |
| 28–33 | `Flight Flighty ID`, `Airline Flighty ID`, `Departure Airport Flighty ID`, `Arrival Airport Flighty ID`, `Diverted To Airport Flighty ID`, `Aircraft Type Flighty ID` | UUIDs. Keep `Flight Flighty ID` to de-duplicate re-imports. |

**Parser gotchas:**
- Match columns **by header name, not position**. One importer ([myflight.life](https://myflight.life/help/import-flights/flighty)) reports a column order different from the one above and no plain `Date` column, so fall back to the date part of `Gate Departure (Scheduled)` / `Take off`.
- Skip rows where `Canceled=true`, and draw the arc to `Diverted To` when it is set.
- The export may include **friends' flights** that the user tracked but did not fly. Let users untick these in the import preview.
- If a user opened the file in Excel, the dates may be in local format (e.g. `1/3/1999`); detect this.

**What Flighty imports:** myFlightRadar24, OpenFlights, App in the Air, Logmyflight, JetLovers and FlightMemory files, plus TripIt sync, calendar sync and email forwarding ([Flighty help](https://flighty.com/help/importing-flights)). It accepts only "original, unmodified" files, and importing flights older than 1 year needs Flighty Pro.

### 3. Other import formats

**OpenFlights**: [official spec, CSV rev 0.41](https://www.openflights.org/help/csv.php). Exported from Settings → Backup to CSV, e.g. `openflights-backup-YYYY-MM-DD.csv`.
- File format: RFC 4180, UTF-8 with a BOM, CRLF line endings, header row ignored.
- Columns: `Date, From, To, Flight_Number, Airline, Distance, Duration, Seat, Seat_Type, Class, Reason, Plane, Registration, Trip, Note, From_OID, To_OID, Airline_OID, Plane_OID`.
- `Date` accepts `YYYY-MM-DD`, `MM/DD/YYYY`, `DD.MM.YYYY` or year-only, with an optional ` HH:MM[:SS]`.
- `From`/`To` take IATA *or* ICAO codes.
- `Airline` is the full airline **name**. The 2-character prefix of `Flight_Number` overrides it.
- `Distance` is in miles; `Duration` is `HH:MM`.
- Coded fields: `Seat_Type` is W/A/M; `Class` is F/C/P/Y; `Reason` is B/L/C/O (business/leisure/crew/other).
- Only `Date` (date part), `From` and `To` are mandatory.
- **Recommendation:** use this as *our* export format too. It is an open spec that many apps can import.

**myFlightradar24**: [FR24 support](https://support.fr24.com/support/solutions/articles/3000115530--can-i-upload-flights-via-csv-). Exported from my.flightradar24.com/settings/export, e.g. `flightdiary_YYYY_MM_DD_HH_MM.csv`.
- Columns: `Date, Flight number, From, To, Dep time, Arr time, Duration, Airline, Aircraft, Registration, Seat number, Seat type, Flight class, Flight reason, Note, Dep_id, Arr_id, Airline_id, Aircraft_id`.
- Airports are written as `Amsterdam / Schiphol (AMS/EHAM)` and airlines as `Delta Air Lines (DL/DAL)`. Parse the codes inside the brackets.
- Times are `HH:MM:SS`.
- Coded fields: `Seat type` is 1=window, 2=middle, 3=aisle; `Flight class` is 1=economy, 2=business, 3=first, 4=economy+, 5=private.
- Old year-only or month-only dates export as **blank** ([myflightpath](https://myflightpath.club/docs/import/flightradar24)). Flag those rows for the user to fix rather than dropping them silently.
- Date, From and To are mandatory.

**TripIt**: the [public API is closed to new developers](https://tripwaffle.com/tripit-exporter/) ("no longer available for new developer integrations", TripIt help centre, checked Sept 2026). Existing OAuth 1.0a apps still work.
- Workable options:
  - **Private iCal feed** (Settings → Calendar feed, `https://www.tripit.com/feed/ical/private/<token>/tripit.ics`). It is read-only and keeps updating, but the secret URL has to be treated as a password. Flight events carry the flight number, airports and times in SUMMARY/DESCRIPTION text, so they need parsing, e.g. with `node-ical` plus a regex.
  - **Per-trip `.ics` export** from the website.
- TripIt has no CSV export. The feed may leave out trips older than about 90 days, and TripIt suggests the per-trip export for those.
- **Recommendation:** accept `.ics` uploads and a pasted feed URL in v1.1, not in the MVP.

**Also worth a cheap adapter later:** App in the Air (shut down; users still hold its export files), JetLovers, FlightMemory, and **any calendar `.ics`**.

### 4. APIs that turn a flight number + date into a route

| API | Free tier | Historical depth | Fit for flight no. + date → route | Catches |
|---|---|---|---|---|
| **[AeroDataBox](https://aerodatabox.com/pricing)** (RapidAPI / API.market / direct) | Basic: free with a small quota (about 400 units/mo on API.market; a 7-day trial on the provider's own portal); 1 req/s. Paid plans from about **$7.50–8/mo for 5,000 units** and $19/mo for 40,000. | **Up to 365 days back** (180 on Pro), plus schedules up to 365 days ahead. | **Best fit.** `GET /flights/Number/{BA117}/{date}` costs 2 units, so the free tier covers about 200 lookups a month. A range endpoint covers up to 7 days per call. | Free plans need **visible attribution** and are **non-commercial**. You may **store the data for only about 7 days** unless an exception applies (Terms Art. 5), so persist only the user-confirmed route (airports and times), not the raw API payloads. |
| **[AviationStack](https://aviationstack.com/pricing)** | Free: **100 req/month**, non-commercial. | Only about the **last 3 months**, as a sliding window, and **only on paid plans**. Basic is $49.99/mo for 10k requests. | Poor. The free tier has no historical lookups, and paid plans go back only 3 months. | Expensive overage (about $0.02 per request on Basic). |
| **[OpenSky Network](https://openskynetwork.github.io/opensky-api/rest.html)** | Free for research and non-commercial use; OAuth2 client credentials. 4,000 credits a day per endpoint group for a signed-in user (400 anonymous, 8,000 for feeders). | Flights are processed overnight, so only yesterday and earlier. `/flights/aircraft` covers at most a 2-day window (30 days in older docs); arrival and departure queries at most 2 days. | **No.** The REST API has **no route or schedule data** and no lookup by flight number. You query by ICAO24 transponder address or airport, and it returns ADS-B-estimated departure and arrival airports. | Usable only as a free sanity check on take-off and landing times. Commercial use needs a licence. |
| *[Flightradar24 API](https://fr24api.flightradar24.com/subscriptions-and-credits)* (for reference) | None free. Explorer is **$9/mo** for 30k credits, 10 req/min and 30 days of history. Essential is $90/mo with 2 years of history. | Flight summaries go back to 2022-06-01. | Good data and cheap to start, but Explorer's 30-day history is too short for back-filling old flights. | Paid only. |

**Decision for the MVP:**
1. Import files as the main path: **Flighty CSV first**, then OpenFlights and myFlightradar24. All three already contain the full route, so most imports **need no API calls**.
2. Add flights manually with **airport-pair entry** (offline, using the [OurAirports](https://ourairports.com/data/) / OpenFlights airport tables), with an optional **flight number + date** lookup through **AeroDataBox**. Cache the result and save only the airports and times the user confirms.
3. Make no promises about lookups for flights more than 1 year old: users enter the airports for those by hand. Flighty has the same limit: it says data before 2006 doesn't exist and data from 2006–2011 is patchy.
4. Ship our own export in OpenFlights CSV format, so users can leave whenever they want. This builds trust with collectors.
5. Do the TripIt `.ics` import and calendar `.ics` import after the MVP.

**How this changes the plan:** "import from Flighty" can only mean a CSV upload, never a live sync, so onboarding copy should walk people through the 4-tap export path. The importer (parsing, preview with tick boxes, de-duplication by Flighty ID or by date+flight+route) is the core flight feature, and the flight-data API is a minor add-on (about $8–19/mo at launch scale).

## 4. Domain

_Checked 2026-11-30 against the registry RDAP servers (Verisign for .com/.net, rdap.org for others) and DNS. "Available" means RDAP returned 404 and the name has no nameservers. Premium/registry pricing was not checked; confirm the price at checkout._

### travelmemories.com is taken
- Registered 2001-10-02 at GoDaddy. It expires 2027-10-02 and was last changed 2026-09-09.
- It's parked on ParkLogic nameservers and serves an ad/redirect page. There's no product on it.
- All four `client*Prohibited` locks are set. That's normal for an owned domain, so it won't drop soon.
- **Can we buy it?** Probably. A parked domain owned for 25 years is usually for sale at the right price. Make an anonymous offer through GoDaddy Domain Broker and set a ceiling first. Low four figures is plausible for a two-word .com but **not verified**.

### Other "travelmemories" endings
| Domain | Status |
|---|---|
| travelmemories.net | Taken (2014, OVH) |
| travelmemories.app | Taken (registered 2026-10-05) |
| mytravelmemories.com | Taken, parked on Sedo (probably for sale) |
| travelmemories.co | **Available** |
| travelmemories.io | **Available** |
| travelmemories.travel | **Available** |
| travelmemori.es | **Available** |

### Fallback names (all available)
| # | Domain | Why it fits |
|---|---|---|
| 1 | **passportalbum.com** | A .com. "Album" speaks straight to stamp collectors, and `passportalbum.com/@user` reads well. |
| 2 | **wherestamped.com** | A .com. A question-shaped brand ("Where've you been stamped?") and a good hashtag. |
| 3 | **theentrystamp.com** | A .com. Names the core thing being collected, the immigration entry stamp. |
| 4 | **passportwall.com** | A .com. A "wall" is a public profile you show off. |
| 5 | **passportshelf.com** | A .com. Has a collector/display feel. |
| 6 | **travelmemories.co** | Keeps the current brand. Short, and fine for a launch. |
| 7 | **travelstamps.app** | Descriptive. The .app ending forces HTTPS. |
| 8 | **passportstamps.app** | Exact-match for the search term ("passport stamps app"). |
| 9 | **entrystamps.app** | Collector-specific. |
| 10 | **stampdex.app** | A Pokédex-style "collect them all" angle. |

Also available: travelmemories.io, travelmemories.travel, stampwall.app, passportpage.app, visapages.app, mystamps.travel, stampbook.travel, stampfolio.travel, collectstamps.travel, stampd.travel, mypassportwall.com.

These were taken and are worth noting. Several are aftermarket listings, so they're buyable but cost money: stampfolio.com (Afternic), passportink.com (Afternic), visapage.com (Afternic), passportstamps.com (1999), entrystamp.com, borderstamps.com, inkpassport.com, wanderstamp(s).com, stampatlas.com, passportdex.com, stamped.travel, travelpassport.app, stampbook.app, stamplog.app.

### Recommendation
1. **Register now** (about $10–30 each): **passportalbum.com** plus **travelmemories.co** as a defensive hold for the current brand.
2. **Make an offer on travelmemories.com** through the GoDaddy broker, with a budget cap set by the owner. If it's bought, it becomes primary and the others redirect to it.
3. If the offer fails or is too expensive, launch as **Travel Memories at travelmemories.co**, or rebrand to **Passport Album** (passportalbum.com). Passport Album fits the stamp-collector angle better.
4. Until this is settled, use `travelmemories.example` as the placeholder in code and designs.

## 5. Recommended MVP scope

The MVP is the brief's Phase 2 feature list, with the changes below. Each one comes from the research above. Anything not listed here is as the brief states.

### Positioning
**"Your passport stopped keeping score. We didn't."** Travel Memories is the public home for your real passport stamps. Countries, generated stamps, memories and flights fill in the rest of your travel story. The landing page, onboarding and `/@username` all lead with real stamps, because no competitor shows them publicly.

### In the MVP
1. **Real-stamp album (the hero feature).**
   - Upload, crop and rotate, EXIF/GPS stripping, and the blur tool with a clear warning.
   - Before anything goes public, show a **preview of exactly what will be visible**. Never require or show a full passport page; the album stores the cropped stamp only.
   - Tags: country, entry/exit, port of entry, date and passport book (collectors file stamps by book, as Mapsake does).
   - Back-dating and manual tagging always work. There is no GPS or "on location" requirement (users pushed back on GPS-only proof on HN under Stamped).
   - Automatic MRZ/number detection and blur is a stretch goal. If it isn't reliable, the manual blur plus the public preview is the minimum that ships.
2. **Countries and globe.**
   - Fast picker (search plus tap-on-globe) with an optional year.
   - **Show the counting rule beside every count and %:** UN 193 by default, with a toggle to include territories (travellers already quote both, e.g. "151 of 249 or 118 of 194").
3. **Generated stamps as fill-in, not a catalogue.** One parametric, code-built SVG stamp system: shape, ink, border, date, port and arrows, varied per country. It covers every country and needs no Higgsfield spend. Label them clearly as illustrated, so they never pass as official records. Do not try to match Stampie's 1,000 hand-curated stamps.
4. **Memories as POAP's successor.** Photo, title, place, date, note and serial ("Memory #0042"), each with its own shareable page. No crypto or wallet.
5. **Flights.**
   - Importers: **Flighty CSV first, then OpenFlights CSV and myFlightradar24 CSV.** Match columns by header name, drop the PNR, skip cancelled rows, route diverted flights to `Diverted To`, and handle Excel-mangled dates.
   - Import preview with tick boxes (Flighty exports can include friends' flights), and re-import de-duplication (by Flighty ID, otherwise date + flight + route).
   - Manual entry by **airport pair**, using the free OurAirports/OpenFlights tables. No flight-number lookup in the MVP (see section 6).
   - Stats: total flights, distance, airports, airlines, aircraft and longest flight.
   - Onboarding copy walks users through Flighty's 4-tap export path.
6. **Export from day one:** the full account as JSON, plus flights as OpenFlights CSV. Linked from settings and promised on the landing page.
7. **Sharing.** Dynamic OG images for profiles, stamps and memories, and 9:16 story export. This is the growth loop that made Flighty's Passport take off, so it gets Flighty-level polish, not an afterthought.
8. **Privacy.** Public, unlisted or private profiles. Hide individual items and exact dates.
9. **Pricing stance.** Free, no ads, unlimited countries and stamps, no forced marketing opt-in. No lifetime plans. Any future paid tier only adds new features and never paywalls something that was free.
10. **"Countries that still stamp" page.** A static, sourced page built from section 2's table, linked from the landing page. It serves as SEO and launch-day link bait. Nomadic Map and Stamp Hunt rank for this now, so ours must be interactive (on the globe) to compete.
11. **Data model** as the brief says: a generic `journey` / `leg` with `mode`. Also give stamps a `passport_book` and an `entry`/`exit` field, and reserve a field for land border crossings (Phase 3's top collector feature).
12. **Traveller Score and Class (V2 share hook).** Score, class, "Reveal your class" story, X and Stories share cards, `/@you/vs/@friend` compare page and leaderboards. See section 7 and `DESIGN.md` → "Traveller Score".
13. **Seed `@demo` profile** as the brief says, led by real-looking (original, not replicated) stamp photos.

### Not in the MVP
| Deferred | Why | When |
|---|---|---|
| Flight number + date lookup (AeroDataBox) | Imports already carry routes. The free plan is non-commercial and needs attribution, so production use is a paid service (from about $7.50/mo) that needs Nazeeh's approval | v1.1, after approval |
| TripIt and calendar `.ics` import | TripIt's API is closed to new developers. The `.ics` feed needs text parsing and only covers about 90 days | v1.1 |
| Proof tiers (GPS or on-location badges) | Must stay optional, never a gate. Not needed for launch | Phase 3 |
| Automatic stamp reading (country/date detection) | Nice to have, as in Mapsake. Manual tagging is enough to launch | Phase 3 |
| AviationStack, OpenSky, Flightradar24 API | Wrong fit or too short a history (section 3) | Not planned |

### Phase 3 ranking (preliminary, to revisit after launch)
1. **Travel Wrapped / year-in-review.** Now the yearly re-run of the MVP's Traveller Class reveal (section 7), scored on that year's trips.
2. **Land border crossings** as their own collectible. Real stamps still come from land borders while airports move to e-gates.
3. **Achievements and badges** ("50 countries club", equator, Date Line). Reddit asks explicitly for "some kind of badge as proof" and for sharing it.
4. **Boarding-pass gallery** (Stamp Hunt already scans boarding passes).

The rest of the Phase 3 list goes to `ROADMAP.md`. The evidence for transport modes beyond flights was thin in this research.

## 6. How the research changed the plan

| The brief assumed | The research found | Change |
|---|---|---|
| Real stamps are "the soul"; generated stamps are the second kind | About 10 apps already generate stamp passports, and Stampie has an @username web passport. Nobody shows real stamps publicly | Real stamps lead every screen. Generated stamps are a code-built fill-in, labelled as illustrated |
| Import from Flighty "where possible" | Flighty has no API. Unofficial routes break its ToS | Flighty means CSV upload only, plus a guided export walkthrough |
| Free-tier APIs enrich flight number + date into a route | AeroDataBox is the only good fit, and its free tier is non-commercial. AviationStack's free tier has no history. OpenSky has no route data | No paid API in the MVP. Airport-pair manual entry instead. AeroDataBox after approval |
| TripIt and myFlightradar24 imports | TripIt's API is closed to new developers. myFR24 has a clean CSV export | myFR24 CSV is in the MVP. TripIt `.ics` moves to v1.1 |
| Export not mentioned | Lost data, App in the Air's shutdown and POAP's wind-down are top user fears | JSON and OpenFlights CSV export ship in the MVP and are promised on the landing page |
| Pricing not mentioned | Paywalls added after the fact are the #1 complaint about Been, Visited and Skratch. Flighty's premium prompts annoy users | Free, no ads, no lifetime plans, never paywall something that was free |
| "% of the world" | Travellers count against different lists (UN 193 vs 249 countries and territories) | Show the counting rule beside every count, with a territories toggle |
| "Stamps are disappearing" is a marketing angle | Confirmed with dates: EES 10 Apr 2026, US 1 Oct 2026, plus about 10 more countries. Press coverage is ready-made | It becomes the core story: landing hero copy, launch thread hook and a "countries that still stamp" page |
| Proof of being there (POAP-style) | POAP is winding down. HN users dislike GPS-only proof | Memories need no proof. Optional proof badges later, never a gate |
| Placeholder domain until confirmed | travelmemories.com is parked (probably buyable). .co is available | Keep `travelmemories.example` in code and designs until Nazeeh decides (section 7) |
| Generated textures and stamps via Higgsfield | A parametric SVG stamp system covers every country for free | Higgsfield spend goes to the hero loop and textures only, keeping the total well under $5 |

## 7. Traveller Score and Traveller Class

_Research for V2's share hook: a Wrapped-style score and class every user can reveal, share on X and compare with friends. The formula and class rules live in `DESIGN.md` → "Traveller Score"; this section is the evidence behind them._

### TL;DR
- **Identity beats rank for most people.** Duolingo found the top 10% of XP earners drove over half of 2020 Year in Review shares; adding the XP percentile in 2021 raised sharing, mostly among top learners, so it then added behaviour-based styles so less competitive learners also had something to celebrate ([Duolingo](https://blog.duolingo.com/year-in-review-behind-the-scenes/)). We ship both: a **class** everyone is proud of, and a **score + percentile** for people who want to compete.
- **Named types travel; codes and numbers anchor them.** Spotify's 2022 Listening Personality is 16 named types built from four axes ([Spotify](https://newsroom.spotify.com/2022-11-30/get-to-know-your-music-listening-personality-from-2022-wrapped/)); 16Personalities pairs a portable code with a name and a one-liner, e.g. "Architect, INTJ-A" ([16Personalities](https://www.16personalities.com/personality-types)). Our result = **class name + mascot + one-liner + score + tier**.
- **Comparison works best when the friend doesn't simply lose.** Spotify's Blend shows overlap and a shared playlist ([Spotify 2021](https://newsroom.spotify.com/2021-12-01/the-wait-is-over-your-spotify-2021-wrapped/)); been and Visited compare maps and show friend-exclusive countries ([been.travel](https://been.travel/), [Visited](https://visitedapp.com/)). The compare page leads with shared countries and "only you" countries, then the head-to-head.
- **No travel app owns a fun traveller score yet.** Flighty Passport has flight stats and friend comparison but no traveller score or percentile ([Flighty](https://flighty.com/passport)); been/Visited show % of the world, not a cohort percentile. The serious leaderboards (MTP, NomadMania, Nomads.com) are for hardcore country counters. This gap is the hook.
- **Rarity is measurable for free.** The World Bank's ST.INT.ARVL series (from UN Tourism) gives arrivals per country, e.g. 2019 France ≈217.9M vs Tuvalu ≈3,600 ([World Bank API](https://api.worldbank.org/v2/country/TUV;FRA;MHL/indicator/ST.INT.ARVL?format=json&date=2019:2024)). It counts arrivals, not people, methods differ, and recent years are often null ([metadata](https://databank.worldbank.org/metadataglossary/world-development-indicators/series/ST.INT.ARVL)), so we use a frozen, log-scaled snapshot and treat missing values as neutral.
- **Hard to game = verify the top, not everyone.** NomadMania makes verification mandatory only for the top 100 and anyone claiming all 193, samples entries and shows badges ([NomadMania](https://nomadmania.com/verification/)); MTP asks for proof occasionally and accepts entry stamps, not visas or lone photos ([MTP rules](https://mtp.travel/rules-for-visits)). Our real-stamp album is a natural proof layer.

### How Wrapped-style results drive sharing
| Product | Format | Copy / identity device | Comparison mechanic | What we take |
|---|---|---|---|---|
| **Spotify Wrapped** | Full-screen portrait story carousel, tap to advance; "Share This Story" exports a static card ([How-To Geek](https://www.howtogeek.com/how-to-find-spotify-wrapped-2024/)); direct posting to Stories, TikTok, WhatsApp, Line ([2022](https://newsroom.spotify.com/2022-11-30/everything-you-need-to-know-about-2022-wrapped/), [2024](https://newsroom.spotify.com/2024-12-04/wrapped-user-experience-2024/)) | Audio Aura (2021), Listening Personality (2022), Music Evolution phases (2024); newsroom openly invites "#humblebrag" | Top-fan percentile per artist (2024); Blend for two friends (2021); Playing Cards quiz | Story sequence that ends on an identity card; percentile anchored to something specific; a two-person blend |
| **Spotify scale** | — | — | — | 227M users engaged with 2023 Wrapped ([Spotify](https://newsroom.spotify.com/2024-12-04/10-years-spotify-wrapped/)), 245M+ in 2024, beating 2023 within seven days ([Q4 2024 call](https://stockanalysis.com/stocks/spot/transcripts/247171-q4-2024/)); Sprinklr estimates 2M+ X users shared 2024 Wrapped ([Sprinklr](https://www.sprinklr.com/blog/spotify-social-listening/)) |
| **GitHub Unwrapped** (Remotion) | Personal year-in-review video, three themes, MP4 export for X/LinkedIn ([Hunted](https://hunted.space/product/remotion/launches/github-unwrapped-2023), [repo](https://github.com/remotion-dev/github-unwrapped/)) | Entry copy "Type your username to get started!" ([site](https://githubunwrapped.com/)) | None in-app; comparison happens in replies | A shared result must make the next step obvious: our card's URL is the CTA (`travelmemories.com/@username`) |
| **Duolingo Year in Review** | 2019 stats email → 2020 in-app recap with sharing ([Duolingo](https://blog.duolingo.com/year-in-review-behind-the-scenes/)) | Flattering, specific styles: "Midnight Muncher", "Curious Polyglot" ([2021](https://blog.duolingo.com/year-in-review-2021/)) | XP percentile; themed leaderboard badge | Classes must be specific and flattering; percentile is the brag for the top |
| **Strava Year in Sport** | Static and video exports; friend quizzes ([Strava](https://communityhub.strava.com/what-s-new-10/your-2024-year-in-sport-is-here-8084)); separate aggregate trend report ([press](https://press.strava.com/articles/strava-releases-annual-year-in-sport-trend)) | "You put in the work. You earned the kudos." | Friends inside the recap | Celebratory opener; a public "state of travel" report for launch press |
| **16Personalities** | Public type pages, friend Type Guesser ([friends](https://www.16personalities.com/entp-friends)) | Code + name + one-liner | Curiosity about friends' types, no numeric winner | "What kind of traveller are you?" is a conversation, not just a ranking |

**Why people share.** A UNC thesis found people use Wrapped to position themselves in social groups, and expected judgement shapes what they share ([UNC](https://doi.org/10.17615/tg48-kp03)). A CHI interview study found percentiles made some people feel accomplished, while assigned personas prompted reflection but could feel inaccurate ([CHI](https://dl.acm.org/doi/full/10.1145/3772318.3790916)). Commentators note feeds make low numbers feel inadequate ([The Conversation](https://theconversation.com/spotify-wrapped-how-sharing-your-music-tastes-can-drive-feelings-of-fomo-196825)). Design consequences: always show *why* you got your class (the rule in plain words), let users see their runner-up class, never put a low score on the default share card, and frame percentiles only when they flatter (top 50% or better; otherwise show the class and best stat).

### Real traveller archetypes we drew on
| Source | Archetypes | Signal we can actually measure |
|---|---|---|
| Plog ([paper](https://journals.sagepub.com/doi/10.1177/001088047401400409)) | Allocentric (seeks the unfamiliar) ↔ psychocentric (familiar, well-serviced places) | Average rarity of countries visited |
| Cohen 1972 ([outline](https://tourismteacher.com/cohens-tourist-typology-types-of-tourists/)) | Drifter, Explorer, Individual Mass Tourist, Organized Mass Tourist | Rarity + breadth |
| Destination Canada Explorer Quotient ([profiles](https://archives.destinationcanada.com/sites/default/files/archive/2013-01-01/Tools_ExplorerQuotient_Profiles_2015_EN.pdf), [BC training](https://www.destinationbc.ca/content/uploads/2018/07/EQ-Presentation_FULL.pdf)) | Free Spirits, Cultural Explorers, Authentic Experiencers, Personal History Explorers, Gentle Explorers, Cultural History Buffs | Mostly motives; not inferable from our data, so used for tone only |
| VisitBritain ([toolkit](https://www.visitbritain.org/sites/ind/files/2023-06/chapter_4_-_the_type_of_inbound_travellers_-_2nd_edition_-_pdf_accessible_compressed.pdf)) | Seekers (formerly Buzzseekers), Explorers, Adventurers | Tone |
| Skift × ZS ([Skift](https://skift.com/2026/06/16/travelers-driving-premium-demand/)) | The Points Player, The Live Tourist, The Inelastic Business Traveler | Flights per year, but motives aren't in a flight log |
| Amex 2024 ([report](https://www.americanexpress.com/en-us/travel/discover/img/gtt2024/AMEX_GLOBAL_TRAVEL_TREND_REPORT.pdf?v=0)) | 57% more likely to go solo on a quick weekend getaway | Many short-haul round trips |
| Expedia Unpack '25 ([report](https://www.expedia.com/unpack-travel-trends/wp-content/uploads/2024/10/Unpack-25-Trend-Report_US-EN_B2C.pdf)) | "Detour Destinations": 63% likely to visit a less-crowded alternative | Rarity |
| Country-counting clubs: TCC ([list](https://travelerscenturyclub.org/countries-and-territories/)), MTP ([FAQ](https://mtp.travel/blog/16-faq)), NomadMania ([rankings](https://nomadmania.com/rankings/)) | TCC full member at 100 of 330 places; MTP "UN Grandmaster" for all 193; NomadMania's DEEP = regions ÷ countries | Country count (Centurion), continents, depth |
| Stamp collectors: [Our Passports](https://ourpassports.com/about/), [Park stamps](https://www.parkstamps.org/faq.php) | People who collect passport ephemera, hand stamps and transit routes | Real stamps uploaded (our soul feature) |

**Takeaway:** industry segments are motive-based (culture, roots, luxury) and can't be assigned from countries, flights and stamps without a quiz. So our classes are **behavioural**: every one is assigned by a rule on data the user already has, in the spirit of Duolingo's styles, and named in a cute, travel-native voice rather than marketing jargon. The full list of 12 classes with rules and mascots is in `DESIGN.md` → "Traveller Score".

### Leaderboards and trust: what the serious clubs teach
- **Counting rules must be visible.** TCC counts 330 places and accepts a fuel stop if you disembark ([FAQ](https://travelerscenturyclub.org/FAQ.pdf)); MTP excludes airport transfers ([rules](https://mtp.travel/rules-for-visits)); NomadMania says a step across a border and back doesn't count ([minimum visit](https://nomadmania.com/minimal-visit/)). Our rule: UN 193 + territories toggle (already in the MVP), and "you entered the country" with transit not counted.
- **Verify by sampling at the top.** NomadMania's mandatory verification for the top 100 and 193-claimants, with sampled review and badges, is the model for our "Ink-verified" leaderboard badge.
- **Existing tables are dry.** Nomads.com's ranking is a spreadsheet of distance, countries, coverage and trophies ([ranking](https://nomads.com/ranking)). Ours should feel like a boarding-pass list with mascots, and default to *people you follow*, where it is fun, not intimidating.

### What this changes in the plan
- **MVP (Phase 2) adds:** Traveller Score, Traveller Class, the "Reveal your class" story, X (16:9) and Stories (9:16) share cards, `/@you/vs/@friend` compare page, and leaderboards (global, home country, following). Phase 3's "Travel Wrapped" item becomes the yearly re-run of this reveal ("Your 2027 in travel") instead of a new feature.
- **Data the MVP must store for it:** home country (required at signup, editable once per year), country visit entry type (visited / transit), land border crossings (promoted from "reserved field" to MVP input), and the frozen rarity table (`rarity_2019_v1`).
- **Launch kit (Phase 4):** the thread leads with **"What kind of traveller are you?"**, posting the 12 mascots as a grid, the founder's own card, and the link. A "State of travel" post (most and least common classes, rarest countries logged) follows Strava's aggregate-report pattern a week after launch.

Source notes with every fact checked: `sources.md` (57 facts, 59 sources).

## 8. Decisions for Nazeeh
These are hard stops in the brief (paid services and domains), so nothing has been bought or signed up for.
1. **Domain.** Recommended: register **travelmemories.co** (about $10–30) now as a hold on the current brand, and decide whether to make a capped broker offer on travelmemories.com or rebrand to **Passport Album** (passportalbum.com, available). Design and build continue on `travelmemories.example` meanwhile.
2. **AeroDataBox** (from about $7.50/mo) for flight-number lookups in v1.1. Not needed for the MVP.
