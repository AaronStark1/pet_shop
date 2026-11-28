# Prompt: the Pet Pals showcase reel (45 s, filmed from the running site)

You are a senior motion designer and a pipeline engineer working in the **pet_shop** repo (`/Users/aaron.correya/Development/pet_shop`). Build a **45-second showcase reel** that walks through the real six-page site, then ship it in three cuts: a **16:9 master**, a **README web cut** and a **9:16 vertical cut** for social. Hold it to the production standard of the Cook With Me / SpecShield reels and reuse that pipeline, adapting it where this static site needs something different.

This brief is written for **Opus 5.5 at max thinking**: spend the budget on verification and repair, not on deliberation.

The reel must be **filmed from the running site**: real HTML, real CSS motion, real pet names, prices and copy. Nothing in it may be mocked up as UI. Graphics drawn by the reel itself (title, transitions, cursor, captions, end card) must be plainly reel graphics, never fake app screens.

**Creative spine — "from hello to forever home."** The reel is adorable on purpose: every cut uses one of the site's own motifs (paw print, bubbles, hearts and paws, fishbowl, paw parade), the score is a cosy toy-shop music box with boops, chirps and plinks, and the imagery is the site's real pet photography plus its inline SVG critter cast (pup, cat, bunny, goldfish) — never a stock mascot from another brand. Cute comes from the characters; polish comes from restraint.

**This is a one-shot run.** The user starts it and expects the finished reel at the end, with no check-ins. Never stop to ask for confirmation, wait for approval between steps, or end with a plan instead of outputs.
- Work through §12 in order, verifying each step yourself.
- When a check fails, fix it and re-check. If it still can't be made to work, take the fallback named in this brief and carry on.
- If there is no named fallback, choose the simplest honest alternative that keeps the brand rules, and record it in the final report.
- Stop early only for something outside your control, such as the site not starting. Even then, finish everything that doesn't depend on it.

Do not commit or push. **Do not change any site code** (`index.html`, `pets.html`, `services.html`, `about.html`, `testimonials.html`, `contact.html`, `index.css`, `main.js`, `motion.js`, `images/`, `fonts/`). If a shot seems to need a change, work around it in `tools/showreel/` (film it differently or cut the moment) and note it in the final report. Never add a hook to the site.

---

## 1. Read first

**The reference pipeline — Cook With Me** (`/Users/aaron.correya/Development/cook-with-me/tools/showreel/`). Read all of it before writing code: `timeline.mjs`, `fixtures.mjs`, `shots.mjs`, `capture.mjs`, `reel.html`, `render.mjs`, `lib/{vclock,score,cover}.js`. It films an Angular app under virtual time; this site is static, so replace its API fixtures with a local asset/font cache and localStorage seeding, but keep the architecture. The longer brief it follows is `cook-with-me/docs/prompts/reel.md`.

**The origin pipeline — SpecShield QA** (`/Users/aaron.correya/Development/HacktoberFest/specshield-qa/showreel/`). Read `lib/vclock.js`, `capture.mjs`, `shots.mjs`, `showreel.html`, `lib/score.js` and `render.mjs`. The write-up in `cook-with-me/docs/prompts/reel-specshield-analysis.md` explains the technique; where it disagrees with source, source wins.

**This app.** Read all of it, since the reel depends on details in the markup:
- every HTML page, especially the shared SVG sprite (`<symbol id="i-paw|i-heart|i-star|i-sparkle|…">`), the home hero (`#banner`, `.hero-title`, `.hero-mascot`, `.hero-float`, `.hero-stat`, `.marquee`), the catalog (`#pet-search`, `#pet-sort`, `.filter-pill`, `.pets-grid`, `#no-pets-found`), and the contact form (`#contact-form`, `.form-cat`, `.map-frame`);
- `index.css` — tokens (§1), cross-document `vt-paw` view transition and `@keyframes vt-paw` (§0), critter library and named-part keyframes (§7), reveals (§10), page-specific sections (§11–§17), particles (§18), reduced motion (§19);
- `motion.js` — `PetMotion.burst`, `confetti`, `stamp`, `flip`, `spriteIcon`, `fxLayer`, `initReveal`, `initInView`, `initTilt`, `initPressFeedback`;
- `main.js` — all ten blocks, especially §3 Favourites, §4 catalog, §5 contact form, §8 scroll chrome, §9 footer bunny/stage, §10 mascot/marquee/paw trail;
- `PROMPT_FABLE_REVAMP_V2.md` for design intent only, and `git log` for what actually shipped. **Trust the code, not the brief.**

---

## 2. Facts about the app the reel depends on (verified 2026-11-27; re-check them)

**Stack and run.** Six static pages, one stylesheet, two scripts, no build step, no framework and no backend. Serve from the repo root with `python3 -m http.server 8765`; film `http://localhost:8765/*.html`. `file://` breaks the self-hosted font and view transitions — never film from it.

**Palette** (`index.css` `:root`, fixed — do not introduce new hues):

| Token | Hex | Role |
|---|---|---|
| `--color-hero-bg` | `#FBCB5B` | signature gold |
| `--color-canvas-light` | `#FFFDF5` | page |
| `--color-brand-blue` | `#2D4D8A` | ink, borders, shadows |
| `--color-accent-blue` | `#5E76C5` | periwinkle |
| `--color-sky-blue` | `#89CFF0` | bubbles, fishbowl water |
| `--color-terracotta` | `#CE865E` | warm critter fill |
| `--color-coral-pop` | `#FF624F` | energy, CTAs, prices |
| `--color-pure-white` | `#FFFFFF` | |
| `--color-dark-slate` | `#17233D` | text, footer |
| `--color-butter` / `--color-sky-wash` / `--color-peach-wash` | `#FFF1C9` / `#E4F4FC` / `#FBE6DA` | washes |

Tints only as flat `color-mix()` / `rgba()` of these. **Dark-slate (or brand-blue) text on coral — never white on coral.** Hard shadows only: `3/5/8px` brand-blue, `6px` coral, `8px` gold; radii `12/20/28/999px`; `3px` brand-blue border.

**Type.** Titan One is self-hosted at `fonts/titan-one-latin.woff2` and has **no ₹ glyph** — the CSS range intentionally falls through to Fredoka for prices. Fredoka (headings) and Inter (body) are loaded from Google Fonts; cache those woff2 files and the CSS during fixtures and fulfil them locally. Type scale: Titan One for wordmark/display, Fredoka for headings/captions/labels, Inter for body.

**Real content (never invent more).**
- Home: "PET PALS" wordmark with coral/periwinkle drop layers, "Best friends for every family", "16 companions / across 4 families", "Family-run / since 2010"; featured Golden Retriever ₹25,000 and a Pet Grooming spa card; bottom cat/pup/bunny panels and a critter stage.
- Marquee: `ETHICAL BREEDING · SPA GROOMING · VET APPROVED · PURE JOY · HEALTHY PAWS · ADOPT LOVE · FOREVER HOMES`, paw-separated, 36 s linear loop; scroll velocity sets `playbackRate` up to 4.5×, settling after 220 ms.
- Catalog: 16 pets in 4 categories — Dogs (Golden Retriever 25000, Beagle 15000, Labrador 20500, Cane Corso 45000); Cats (Persian 10000, Siamese 30000, British Shorthair 50000, Bengal 35000); Bunnies (Creme d'Argent 40000, Blanc de Hotot 5000, Alaskan 10000, Holland Lop 15000); Aquatic (Oscar 200, Angelfish 180, Black Moor 100, Siamese Fighting fish 1000). Favourites filter, live search over name/description, sort `featured | price-asc | price-desc | name-asc`, deep links `#dogs|#cats|#bunnies|#aquatic|#favourites`.
- Services: Pet Grooming, Veterinary Care, Pet Training, Aquarium Cleaning, each with a critter vignette (bath bubbles, vet cat, training pup, fishbowl fish).
- About: founded 2010, team Barnaby / Cleo / Pip / Milo, four commitment tiles; Testimonials: the existing five-star quotes (never add a review or reviewer); Contact: real field names, `mailto:` hand-off, URL pre-fill `contact.html?service=…&pet=…`.

**Behaviour the shots rely on (all real, all in code).**
- **Shell:** focus-trapped mobile drawer; skip link; `@view-transition` with a growing **paw mask** (`--paw: 2px → 62vmax at 52% → 340vmax`, eased `.2,.8,.3,1` then `.6,0,.9,.5`, 760 ms) on cross-document navigation; scroll-progress bar with a trotting pup; back-to-top ball launch; footer bunny hop every 12 s while in view; footer critter stage with a running pup, ball, watching cat, snoozing pup and jumping fish, tappable for a 5-particle burst.
- **Reveals (`motion.js`):** `[data-reveal]` rise/slide/photo-reveal/`pop` word split, IntersectionObserver threshold 0.12 with `rootMargin 0 0 -6% 0`, plus a 1.2 s load safety net; `[data-loop]`, `.stars`, `.site-footer` use a 0.25-threshold observer; star fill, avatar bounce/hop, peek-inview, `zzz`/`snooze` in the empty state.
- **Effects (`motion.js`):** `burst()` 7 particles default, `confetti()` 22 particles with 190 px spread and 1400 ms duration, `stamp()` on `.btn/.filter-pill/.round-arrow/.to-top/.hero-card` press, `flip()` 400 ms `cubic-bezier(.16,1,.3,1)`, pointer tilt ≤6°, paw trail on hero pointermove (10 live max). `EASE_OUT = cubic-bezier(.16,1,.3,1)`, `EASE_SPRING = cubic-bezier(.34,1.56,.64,1)`.
- **Mascot:** tilts ≤6° toward the pointer, clicks hop + 8-particle heart/paw burst, the **5th click within 2.2 s throws full paw confetti** (the easter egg).
- **Catalog:** any filter/search/sort interaction calls `PetMotion.flip`; cards are revealed before the FLIP; pill state is `aria-pressed`; the count announcement is live; the empty state swaps title/description for Favourites.
- **Contact:** perching cat tracks the focused field's centre (±3.2 px/±2.6 px) and blinks on focus; invalid submit shakes every bad field; valid submit shows the envelope state, confetti, waits 900 ms, then assigns `mailto:`; the status text says *"Opening your email app with this message ready to send…"* — **nothing is ever claimed as sent**. The map iframe loads from Google Maps; the site has a branded loading state and a 6 s reveal fallback.

**Do not show or imply anything the app does not have:** a backend or a sent message, timers or bells, a servings/quantity scaler, user accounts or logins, ratings/reviews beyond the five existing star quotes, new testimonials, fake statistics or certifications, a native/app-store app, a map that actually loads, or any other brand's character art. The vertical cut shows the **responsive web app**.

---

## 3. Deliverables and file layout

```
tools/showreel/                     # new; mirrors cook-with-me/tools/showreel/
  package.json                      # playwright-core 1.64.1, ffmpeg-static 5.3.0 (same pins)
  .gitignore                        # node_modules/  out/
  timeline.mjs                      # THE edit decision list: beats, segments, cuts, click/event/
                                    # caption cues; imported by shots, compositor and score
  fixtures.mjs                      # caches Google-font CSS/woff2 + records asset hashes (read-only)
  assets/                           # cached Fredoka/Inter woff2 + font CSS; no app copies
  lib/vclock.js                     # ported from SpecShield / Cook With Me, gaps closed (§5.1)
  lib/score.js                      # the score (§9)
  lib/paw.js                        # paw-mask SDF + cover()/cubic-bezier solvers
  shots.mjs                         # 16:9 shot list
  shots-vertical.mjs                # 9:16 shot list (same beat times)
  capture.mjs                       # --aspect 16x9|9x16, --sheet, --workers
  smoke.mjs                         # clock/data gates from §5.1
  reel.html                         # WebGL2 compositor; ?aspect=16x9|9x16
  render.mjs                        # --aspect, --beats, --at, --range, --audio, --encode, --crf
docs/reel/
  pet-pals-reel.mp4                 # master 16:9
  pet-pals-reel-web.mp4             # README cut (≤ 9.4 MB)
  pet-pals-reel-vertical.mp4        # 9:16 social cut
  pet-pals-reel-thumb.jpg           # 1920×1080 poster
  pet-pals-reel-vertical-cover.jpg  # 1080×1920 cover
```

`npm` scripts: `fixtures`, `smoke`, `capture`, `render`, `beats`, `audio`, each taking `-- --aspect 9x16` where it applies.

Add a `README.md` (or append a **Reel** section if one appears): a "▶ Watch the 45-second reel" link near the top pointing at the web cut with the thumbnail, and a short paragraph covering the files, how to re-render, and the honesty line: *"Filmed from the running site. Fonts are cached locally, catalogue data and copy are the site's own, and the contact form's mail hand-off is neutralised in capture. No message is sent."*

---

## 4. Data: local only, with no writes and no PII

1. **Cache once** (`npm run fixtures`, site served on `:8765`). Fetch `https://fonts.googleapis.com/css2?family=Fredoka…&family=Inter…` and every woff2 it references into `assets/`; record a hash manifest of `images/**`, `fonts/**` and the six HTML files into `fixtures/`. Nothing else may be fetched.
2. **Capture serves everything locally.** In every shot's context, route `https://fonts.googleapis.com/**` and `https://fonts.gstatic.com/**` from `assets/`, and route `https://www.google.com/maps/**` to a flat brand-blue/butter tile (or keep the map out of frame). A cache miss is a hard error. Fail the shot if the page reaches any host except `localhost:8765` or the explicitly fulfilled font/map routes. Never forward a request.
3. **Storage seeding** via `init` in `addInitScript`: `localStorage['petpals:favourites'] = ["Siamese"]` in the Favourites shot and `[]` everywhere else. No other storage is needed (there is no cook/progress state and no session token).
4. **Scripted form input** is sample data only: `Ava Paw`, `ava@example.com`, `Siamese`, a short "Hello! I am interested in adopting…" message. It is typed into the DOM; it is never posted anywhere. Do not print it into fixtures as a real record.
5. **Neutralise the `mailto:` hand-off in capture only.** Override the `href` setter on `Location.prototype` in `addInitScript`, or abort `mailto:` navigation in the browser, so the valid-submit shot ends on the envelope + confetti. Prove in the smoke run that no navigation/mail app occurred. The on-screen status text stays the app's real wording.
6. **Randomness:** `motion.js` uses `Math.random` for particle angle, distance, spin, size and duration; the contact cat uses none. Replace `Math.random` with a seeded PRNG plus a scripted queue so the mascot burst, confetti and footer tap are identical every run.

---

## 5. Capture

### 5.1 The virtual clock: port one, then close its gaps

Port `cook-with-me/tools/showreel/lib/vclock.js` (or SpecShield's) into `lib/vclock.js`. It must drive timers, `requestAnimationFrame`, `performance.now`, `Date` (use a fixed epoch, e.g. 2026-11-27 18:30 UTC), `Event.timeStamp`, CSS/WAAPI animations, the IntersectionObservers used by reveals and in-view loops, and `document.hidden` (keep it false). Pin View Transition pseudos while the paw mask runs. Check these six cases and fix whichever fail:

1. **`playbackRate`:** the marquee's animations get their rate changed by scroll velocity. Advance each driven animation by `dt × playbackRate`, not `now − born`.
2. **End events and promises:** `flip()` and `burst()` rely on `animation.onfinish`/`oncancel`; Angular is absent, but `@view-transition-new(root)` and `animate.leave`-style reveals must still end. Call `finish()` at the end for CSS animations and for transitions if a leaving layer lingers.
3. **App-driven animation state:** the footer bunny calls `animate()` on an interval, the scroll pup sets `transform` on scroll, and particles create and remove themselves. Do not overwrite app-set `currentTime`; skip scroll-driven or app-paused animations and settle images in real time.
4. **`Math.random`:** seeded queue from §4.6. Push deterministic values just before each mascot click and footer tap; assert particle counts/positions in `meta.json`.
5. **Intervals:** the footer bunny's 12 s `setInterval` and the map's 6 s `setTimeout` must fire at scripted virtual times, or be suppressed in shots that don't film them.
6. **Image and font readiness is real time, not virtual.** In each `prepare`, poll in real time (without stepping virtual time) until `document.fonts.check` passes for Titan One/Fredoka/Inter and every on-screen `img` is `complete` with `naturalWidth > 0`. Treat a critter fallback ("Photo coming soon") on any frame as a failed take.

**Prove the clock before filming real shots.** `npm run smoke` films 3 s of each case and prints `--sheet`; view the sheets yourself. Fix and re-run until every case passes.
- (a) a filter click: FLIP finishes, no card left hidden or mid-glide;
- (b) mascot 5th click: full confetti shower, particles removed by the end;
- (c) nav link: paw view-transition completes and the pseudos are gone;
- (d) contact submit: envelope + confetti, no mailto navigation, status text unchanged;
- (e) contact prefill: `?service=grooming&pet=Siamese` selects Grooming and writes the message;
- (f) a scroll: reveals fire, marquee speeds then settles, scroll-pup trots.

Fallbacks: if a leaving layer won't clear, `finish()` transitions as well. If the view transition is unreliable at 180 fps subframes, film page changes as separate shots and use the compositor's paw wipe (§7.1) for that cut. If virtual time can't drive a case at 180 fps, capture that shot at 60 fps with no motion-blur averaging — a clean shot without blur beats a broken one with it.

### 5.2 Browser and viewport

- **Browser:** same flags as SpecShield (`--force-color-profile=srgb --hide-scrollbars`, GPU flags), `reducedMotion: 'no-preference'`, `channel: 'chrome'` or pinned Playwright Chromium. Pin whichever you use.
- **16:9:** viewport **1600 × 900 at DSF 1.5** (stills 2400 × 1350). Zoom headroom 1.25; never zoom past it.
- **9:16:** viewport **432 × 768 at DSF 3** (stills 1296 × 2304), `isMobile: true, hasTouch: true`. This is the app's compact composition: stacked hero, single-column catalog, phone contact form. Hover-only effects (cursor trail, tilt, tile hover) correctly don't appear. Zoom headroom 1.2.
- **Subframes:** 16:9 `SUB_FPS = 180` (3 per 60 fps frame), 9:16 `SUB_FPS = 90` (3 per 30 fps frame). Segment offsets are multiples of 1/SUB_FPS.
- **Disk:** expect ~3 GB of 16:9 JPEGs and ~1.5–2 GB of 9:16 under `tools/showreel/out/` (gitignored).

### 5.3 Shot API additions

Keep SpecShield's fields (`path`, `duration`, `css`, `prepare`, `cursor`, `clicks`, `events`, `scroll`, `anchors`) and add:
- **`init`:** per-shot localStorage seeding and `Math.random` queue;
- **`drags`:** not needed for this site, but keep the field for the paw-trail cursor path;
- **`type`:** `[{ at, selector, text }]` for the search box and contact form, one character per beat;
- **`html`:** query string / hash for deep links (`pets.html#cats`, `contact.html?service=grooming&pet=Siamese`);
- **`hold`:** freeze the clock for a beat while a loop (bunny/marquee) needs to be sampled;
- click, event and caption times are imported from `timeline.mjs`. Never type the same number twice. Anchor names used below: `wordmark`, `mascot`, `dish` (featured card), `filter`, `heart`, `service`, `cat`, `envelope`, `stage`, `brand`.

---

## 6. The edit: 45.0 s at 120 BPM

The grid is 120 BPM: a bar is 2.0 s, a beat 0.5 s; downbeats on even seconds.

**Transition timing rule.** The site's paw mask rushes at 52 % of its 760 ms run; the bubble/fishbowl iris rushes at about 58 % of 900 ms; the heart deal covers at its end. Start each so the rush hits the beat:
- 760 ms paw wipe / paw parade: start = beat − 0.40 s
- 900 ms bubble/fishbowl iris: start = beat − 0.52 s
- 970 ms heart-and-paw deal: start = beat − 0.57 s

Clicks land on beats. A hit lands on every cut. Segments overlap their cuts, so both sides are already moving.

### 6.1 Timeline (16:9 master; 9:16 uses the same times, see §6.3)

| Reel time | Segment / cut | What happens on screen | Camera | Sound |
|---|---|---|---|---|
| 0.00–2.40 | **TITLE** (drawn) | Flat gold field. 0.00–0.90: a cream card with a 3 px blue border and hard shadow slides in from the right (`--ease-out`); at 0.35 a **paw-print mask** opens inside it to reveal the real Golden Retriever photo. "PET" mask-rises at 0.15, "PALS" at 0.22 (Titan One, coral/periwinkle drop layers). A blue rule wipes in at 0.55 with "BEST FRIENDS FOR EVERY FAMILY" in Fredoka. A pup peeks over the card and blinks. | 1.00 → 1.03 | soft hit at 0.0, paw pads pop per toe, a knock per word, pup "boop" at 1.1 |
| 1.43–2.40 | **T1 paw wipe**, forward, 760 ms (rush 2.00) | Gold title → home hero. Five ellipses (pad + four toes) grow from the centre, a 3 px brand-blue rim rides the edge, coral silhouette offset behind. | | whoosh shaped by the mask, **downbeat hit at 2.00, groove starts** |
| 1.43–9.90 | **H** home hero | The real 100svh hero: word-pop title, featured-pal card left, spa card right with drifting bubbles, cat/pup/bunny panels and the two real stats. Cursor enters at 4.30 and rests near the mascot; it tilts toward the pointer, blinks. Click at 5.00 → hop + 8 heart/paw particles. Clicks at 5.50/5.80/6.10/6.40 → **5th click throws the full confetti shower**. Paw trail follows the cursor. Scroll a little at 7.40 so the marquee speeds up, then settles. | 1.00 full poster → 1.08 toward mascot → follow marquee | 8 soft pops, tiny synthesized pup chirp on the hop, shimmer on confetti, paw-step ticks on the trail, marquee whoosh |
| 9.00–9.90 | **T2 bubble iris** (rush 9.50) | Sky-blue/white flat bubbles grow and merge into a circle over the featured card; 3 px blue rim, coral offset, 6 px gold ring leading. | | bubble plinks rising in pitch, clink + hit at 9.50 |
| 9.00–18.00 | **P** pets catalog | Page hero and the filter bar. Click **CATS** at 10.00: pill fills, cards FLIP into four cat cards. Click the heart on **Siamese** at 12.50: badge-bump + heart-pop. Click **FAVOURITES** at 13.50: only Siamese remains. Click **ALL** at 15.00. Type `bunny` at 16.00: four bunny cards FLIP in. Type `zzz` at 17.20: the real sleeping-critter empty state appears. Click **Reset All Filters** at 17.80: grid returns. | 1.15 on pills → follow FLIP at 1.0 → push into Siamese at 1.18 | tick per pill, paper flick per FLIP, heart "boop" at 12.50, soft rounded "z" at 17.20, reset pop |
| 17.40–18.50 | **T3 heart-and-paw deal** (full cover 18.00) | Oversized hearts and paws from the site's sprite arc in from all four edges and cover the frame at the downbeat. Scene swaps underneath to services, then they fly out. | | flick per shape, **hit at 18.00** (full kit returns) |
| 18.00–22.27 | **S** services | Scroll through the four real services. Bath bubbles drift, vet cat's ear twitches, training pup wags, fish's fin swishes; each card vignette rises on reveal. | 1.0 → 1.06 push per card | water plinks, soft splash, woodblock paw step per card, pad swell |
| 21.63–22.27 | **T4 paw wipe**, forward, 760 ms (rush 22.00) | Same language as T1, smaller and quicker. | | whoosh |
| 22.27–26.00 | **AB** about | "Our Story" with the 2010 watermark, the four team names in Fredoka, and four commitment tiles with their real SVG icons and one-line claims. A critter peeks from behind a tile at 24.00. | 1.0 → 1.08 on the story card | warm keys, page-turn flicks, peek "boop" |
| 25.53–26.40 | **T5 paw wipe**, forward, 760 ms (rush 26.00) | | | whoosh |
| 26.00–30.00 | **T** testimonials | The existing featured five-star quote plus two cards. Stars fill on entry with a rising arpeggio; avatars bounce/hop; a buddy critter sends hearts upward. Copy stays exactly as on the site. | 1.0 → 1.12 on the featured quote | star chimes, heart pops, gentle keys |
| 29.53–30.40 | **T6 fishbowl iris** (rush 30.00) | The footer's fishbowl circle grows; a fish jumps through it and drops pop. | | bubble plink + splash, clink at 30.00 |
| 30.00–35.40 | **C** contact | Form card. The cat's eyes track the cursor, then the focused field; it blinks. Type the sample name/email/message. Deliberately submit once empty at 31.50 → real field shake. Fill and submit at 33.00 → envelope state, paw confetti, the real "Opening your email app…" status. **No mailto navigation.** | 1.0 → 1.12 on cat → envelope | keystroke ticks, soft "boing" on shake, envelope rustle, confetti shimmer, small chime — no "sent" sting |
| 34.63–35.40 | **T7 paw wipe**, forward, 760 ms (rush 35.00) | Jump to the prefilled variant. | | whoosh |
| 34.63–37.40 | **C2** contact prefill (`?service=grooming&pet=Siamese`) | Grooming preselected, the real prefilled message present, form card scrolled into view; cat watches. No submit, no confetti. | 1.0 → 1.06 | keys continue |
| 36.93–37.80 | **T8 paw parade**, 760 ms (rush 37.50) | A line of paw prints steps across the frame on the site's 420 ms-step cadence, carrying C2 off and the footer in. | | trot clicks, whoosh |
| 37.43–41.00 | **F** footer critter stage | The bunny hops along the top border (seed the clock so a hop lands on 38.00); running pup trots with bouncing ball, cat's eyes follow the ball, sleeper snoozes with z's, fishbowl fish jumps. Tap the runner at 39.00 → 5 hearts/paws/sparkles. Scroll to bottom so the progress pup trots and the back-to-top ball launches. | 1.0 → pan across the stage | trot clicks, ball bounce, soft "z" flutes, heart pops |
| 40.53–41.40 | **T9 paw wipe**, forward, 760 ms (rush 41.00) | → end card. | | whoosh, hit at 41.00 |
| 41.00–45.00 | **E** end card: the real home hero (header, CTAs, controls and captions hidden by injected CSS; the real wordmark, mascot, featured card and headline kept) | The platter-free hero composition: real "PET PALS" wordmark with its drop layers and the real "Best friends for every family" line. Drawn, aligned to the `#wordmark` anchor: an oversized **PET PALS** lockup above at 41.30, the kicker "DISCOVER · ADOPT · LOVE" at 42.20 and `github.com/AaronStark1/pet_shop` at 42.70. At 43.00 click the mascot (via JS) for one last confetti shower. | 1.00 → 1.04 | keys + pad resolve, shimmer at 43.00, **final hit at 44.00** |
| 44.50–45.00 | gold hold | | | audio fades to silence by 45.00 (loops clean) |

### 6.2 Captions
- **9:16:** captions on (social video plays muted). **16:9:** off, except the title and end card.
- Cues, ≤4 words each, all true, in Fredoka 700 uppercase with the app's toast look:
  - "MEET THE CREW" (4.5–7.4)
  - "FILTER · SEARCH · FIND" (10.6–17.0)
  - "FOUR KINDS OF CARE" (18.6–21.4)
  - "SINCE 2010" (22.6–25.9)
  - "GOOD WORDS, REAL LOVE" (26.6–29.4)
  - "SEND A NOTE" (31.0–34.4)
  - "FOREVER STARTS HERE" (37.5–40.4)
- No caption over the end card; its own type carries the story.

### 6.3 The 9:16 cut
**Same `timeline.mjs` and same WAV.** Only framing differs: re-film every shot at the phone viewport with `shots-vertical.mjs`.
- Hero: stacked wordmark, featured card and stats; mascot centre-bottom. Catalog: single column, scroll-snap pill row; the FLIP still reads. Contact: form first, cat at the card edge.
- Title: hook text in the top third, the paw-reveal card centred, about 820 px across. End card: lockup + URL at the top, hero footage below.
- **Safe zones:** all type and key actions inside x 64–1016 and y 220–1540. Platform UI covers the top bar, bottom 380 px and a right-hand rail.
- **Touch indicator:** no arrow cursor. A 36 px gold square with a 3 px blue keyline, pressing to 0.85 scale and throwing the same 5-particle heart burst on tap; a drag shows the square travelling.

---

## 7. Transition vocabulary (compositor shader modes)

Every transition comes from the site's own motion language. Port `cover()` and the cubic-bezier solver into `lib/paw.js`; evaluate eased values per camera sample and pass them as uniforms, as SpecShield does with `uP`.

- **§7.1 Paw wipe** (T1, T4, T5, T7, T9): the exact `@keyframes vt-paw` shape — an SDF union of one pad ellipse at `(50 %, 60 %)` and four toe ellipses, `--paw` growing 2 px → 62vmax at 52 % → 340vmax at 100 % with the two specified easings. B is revealed inside the union; A holds underneath. A 3 px brand-blue rim rides the boundary on the incoming side and a flat coral silhouette sits 6 px behind it. Forward reveals left→right in paw travel; back mirrors it. No darkening, blur or glow.
- **§7.2 Bubble iris** (T2): 5–7 flat discs (sky-blue, white, butter) with 3 px blue keylines, growing and merging into one circle. Inside: B rotated −12°→0 and scaled 1.10→1.0. Leading 6 px gold ring; outside: A scaled 1→1.05. Circles are allowed because they are bubbles, not a generic lens flare.
- **§7.3 Heart-and-paw deal** (T3): 12–16 oversized hearts/paws drawn from the sprite style — flat coral/gold/blue fills, 3 px blue stroke, hard 4 px offset, −8°…+8° rotation. In with `--ease-out` staggered 40 ms; entry points from the four edges computed from index (no randomness); arcs. Swap A→B only under **verified 100 % coverage** at the downbeat (sample the overlay alpha at the swap frame and assert no holes). Out with `--ease-out`, staggered 30 ms, toward opposite edges.
- **§7.4 Fishbowl iris** (T6): the footer's bowl shape — a flat sky-blue water fill and 3 px blue rim — grows from the anchor; a gold fish arcs through and three drops pop. Inside B, outside A, same scaling law as §7.2.
- **§7.5 Paw parade** (T8): paw prints step across the frame on the site's 420 ms stagger, alternating offset ±9 px like the real `.paw-walk`; A exits left with a slight scale-down, B enters right. Ease `cubic-bezier(.16,1,.3,1)` over 760 ms.
- **In-app transitions, filmed rather than faked:** the word-pop hero, the cross-document paw view transition, filter FLIP, badge-bump/heart-pop, star fill and avatar bounce, mascot hop + confetti, footer bunny hop, scroll-pup trot and ball launch. These are the best transitions in the reel; let them play at full length.

**Motion blur.** Keep 3 subframes × 4 camera samples (~240° shutter). If a paw rim reads soft at the rush, narrow the shutter for transition frames (±1/360 s). **Do not** add bloom, vignette, grain, glow or any gradient pass — this brand is flat and tactile.

---

## 8. Type, colour and drawn elements

- **Colour:** only §2 tokens and flat mixes of them. Pairings: dark-slate/brand-blue on gold, butter, sky or cream; white on brand-blue or dark-slate; **dark-slate on coral**. Never white on coral.
- **Type:** exactly the three families the site uses, from cached/app files. Abort the render if `document.fonts.check` fails for any of them; never render with a fallback face. Titan One: display/uppercase, line-height 0.92–0.98. Fredoka: headings and captions, with the site's 0.14em kicker tracking and a 44 px × 3 px leading rule. Inter: anything sentence-length. Note the ₹ glyph resolves to Fredoka, not Titan One.
- **Reveals:** words mask-rise (translateY 105 % → 0 in a clip, `cubic-bezier(.16,1,.3,1)`, 70 ms stagger) or wipe from the left. Never plain fades of type, never letter-by-letter typing.
- **Shape language:** the site's tactile radii, 3 px blue borders and hard offset shadows (`N px N px 0`). Circles/rounded forms are allowed only where the site has them: critters, bubbles, the fishbowl, the paw mask, the mascot arch and the play button. Sparkles are four-point stars.
- **Forbidden in drawn layers:** gradients (except as the mathematical definition of the paw-mask SDF), glows, glass/`backdrop-filter`, bloom, vignette, lens effects, soft drop shadows. Grep `reel.html` for `createLinearGradient|createRadialGradient|shadowBlur|filter|roundRect` before finishing.
- **Cursor (16:9):** a cream rounded square with a 3 px brand-blue keyline and a hard 4 px blue offset shadow; appears in 120 ms with `--ease-out`, no overshoot. On press it shifts (+2,+2), the shadow collapses, and it throws 7 hard hearts/paws — the site's burst language, not a ripple ring. The house motion is springy but never bouncy into illegibility.
- **Captions:** butter block, 3 px blue border, 6 px blue hard shadow, dark-slate Fredoka 700 uppercase, 0.14em tracking; 26 px in 16:9, 40 px in 9:16, bottom-left. Slide in from the left over 420 ms with `--ease-out`; leave with a clip wipe.
- **Thumbnail and cover:** 16:9 = the end-card frame at ~43.6 s with a play glyph on the mascot (cream disc, 3 px blue ring, dark-slate triangle). 9:16 = the title frame at ~1.3 s (hook + paw-revealed Golden Retriever), no play glyph.

---

## 9. The score (`lib/score.js`)

Use SpecShield's structure: an OfflineAudioContext at 48 kHz stereo, fixed seed, base64 16-bit WAV returned through `renderAudio()`, and **every event time imported from `timeline.mjs`**. Only the sound design is new: a cosy toy-shop music box. All sounds are synthesised; no external audio files.

- **Music:** 120 BPM, F major, **F – Dm – B♭ – C**, one chord per bar, 22 bars; final hit at 44.0, silence by 45.0.
  - Music-box celesta (sine + 2×/3× partials, fast decay) on the off-beats; warm marimba plucks for the catalog and services; pizzicato bass root–fifth; brushed shaker and light woodblock on 2 and 4; filtered-saw pad only under services, testimonials and the end card.
- **Arrangement:** bar 1 keys + paw pops, no drums; 2–9 s groove in; 9–18 s marimba and paper flicks; 18–27 s full kit with warm pad; 27–37.4 s half-time with a soft envelope bed; 37.4–41 s trot groove; 41–44 s drums out, resolve to F, final hit.
- **Sound design, all placed on picture events:**
  - **Paw pop:** sine boop with a short downward bend plus a noise click, on paw-mask toe hits, heart bursts and stamp presses.
  - **Bubble plink:** sine with an upward bend and 120 ms decay, one per bubble in T2 and per drifting bubble in services.
  - **Trot / wood knock:** two-tone woodblock for the paw trail and the scroll pup; faster and lighter than the reference's kitchen knock.
  - **Heart chime:** three inharmonic sine partials on the Siamese heart-pop and testimonial hearts.
  - **Star chime:** ascending arpeggio, one note per star fill.
  - **Envelope rustle:** band-passed noise swell with a small mail chime — **no "sent" sting, no success fanfare that claims delivery**.
  - **Snooze "z":** soft rounded sine with a gentle downward bend for the empty state and sleeper critter; instrumental, never a voice.
  - **Page-turn flick:** 25 ms high-passed noise for FLIPs and card changes.
  - **Confetti shimmer:** fast tremolo bells for the 5-click easter egg, the form envelope and the end card.
  - **Whoosh:** band-passed noise whose gain follows the derivative of `cover()`/`--paw`, so it swells exactly in the wipe's rush; centre frequency follows the mask and pan follows travel.
  - **Clicks:** a soft tick on every press in `meta.json`.
- **Mix:** duck music 4 dB for 120 ms under each effect; small room reverb (~0.8 s IR), not a hall; master `tanh` soft-clip. Normalise to **−14 LUFS integrated, true peak ≤ −1.0 dBTP after AAC** (SpecShield's −13.0/−0.4 is too hot for social). Verify with `ffmpeg -af ebur128=peak=true` on each encoded file; if it misses, run a two-pass linear `loudnorm` on the WAV before muxing.

---

## 10. Render and encode (`render.mjs`)

Use SpecShield's structure: tiny static server (`tools/showreel/` plus `assets/`, `fonts/` and `images/`), N pages, `renderFrame(k)` → JPEG at quality 97, `renderAudio()`, then ffmpeg. Keep the BT.601-full → BT.709-tv conversion and tags, and `-movflags +faststart`.

| Output | Spec | Encode | Budget |
|---|---|---|---|
| `pet-pals-reel.mp4` | 1920×1080, 60 fps, 45.00 s | libx264 `-preset slow -crf 22 -profile:v high -level 4.2 -g 120`, yuv420p, AAC 192k 48 kHz | **≤ 45 MB** (GitHub warns at 50 MB). Raise CRF before cutting content. |
| `pet-pals-reel-web.mp4` | 1280×720, 30 fps | two-pass ABR from frames: `fps=30,scale=1280:720:flags=lanczos`; video ≈ 1.6 Mb/s; AAC 96k | **≤ 9.4 MB** (README drag-and-drop limit 10 MB) |
| `pet-pals-reel-vertical.mp4` | 1080×1920, 30 fps | libx264 `-crf 20 -maxrate 10M -bufsize 20M -profile:v high -level 4.2 -g 60`, AAC 192k | about 15–30 MB |
| `pet-pals-reel-thumb.jpg` | 1920×1080 | from the 16:9 end card + play glyph | |
| `pet-pals-reel-vertical-cover.jpg` | 1080×1920 | from the 9:16 title frame | |

Review modes (use constantly): `--beats` (90 frames, one per 0.5 s, contact sheet), `--at`, `--range a,b,step`, `--audio`, `--encode`. `capture --sheet` gives one frame per 0.25 s per shot.

---

## 11. Acceptance checks (all must pass; report the numbers)

1. **Durations:** every MP4 is 45.00 s ± 1 frame and video and audio are the same length (`ffmpeg -i`).
2. **Specs:** each output matches §10 exactly — resolution, fps, H.264 High, yuv420p, BT.709 tags, AAC 48 kHz stereo. Master ≤ 45 MB; web cut ≤ 9.4 MB.
3. **Determinism:** rendering frames 1.9, 9.5, 12.5, 18.0, 33.2, 43.6 twice gives identical JPEGs. Re-capturing shot P gives identical `meta.json` anchors.
4. **Offline and read-only:** no capture contacted a host other than `localhost:8765` and the explicitly fulfilled font/map routes. No `mailto:` navigation happened. No site file changed; `git diff --stat -- index.html pets.html services.html about.html testimonials.html contact.html index.css main.js motion.js` is empty. Fixtures contain no tokens, real emails or user records.
5. **Real content only:** every pet name, price, service, quote, stat and photo comes from the site. No invented review, stat or certification; no "message sent"; no timers, scaler, accounts, native app or other brand's art. Nothing in testimonials says "PetShop".
6. **Fonts:** Titan One, Fredoka and Inter confirmed loaded in every capture and in the compositor; no fallback face in any frame; ₹ renders in Fredoka.
7. **House rules in drawn layers:** no gradient, glow, bloom, vignette, blur filter, rounded-rect misuse or soft shadow in `reel.html` (grep **and** overlay-pixel sampling). Every circle is a critter, bubble, bowl, paw or play glyph.
8. **The frames that matter** — inspect and save single frames at: 2.00 (T1 rush, paw rim crisp), 6.40 (mascot mid-hop with hearts), 9.50 (bubble iris), 12.50 (heart-pop on Siamese), 17.20 (sleeping empty state), 18.00 (deal at full coverage, no holes), 22.00 (paw wipe mid), 27.20 (stars filling), 30.00 (fishbowl iris + jumping fish), 33.20 (envelope + confetti, status text), 38.60 (bunny and runner in the same frame), 43.00 (end-card confetti). Do this for **both** aspects; in 9:16 nothing important may sit outside the safe zones.
9. **Sync:** every press in `meta.json` has its tick within ±1 frame; every transition's whoosh peak lands within ±2 frames of its rush; paw pops land on the toe reveals; trot clicks match visible steps.
10. **Loudness:** each file measures −14 ± 1 LUFS integrated and ≤ −1.0 dBTP true peak.
11. **Contact sheets:** the `--beats` sheet for each aspect has been viewed. No dead frames, no half-loaded pages or critter fallbacks, no unscripted marquee speed-up, no leftover leaving layers, no real map tiles.
12. **Hygiene:** apart from `docs/prompts/`, `git status` shows only `tools/showreel/` (without `out/` or `node_modules/`), `docs/reel/` and the README note.

---

## 12. Order of work (one continuous run, no stops)

Do these in order, in a single run. Each step ends when its own checks pass, not when the user replies.

**Priority:** finish the 16:9 master and web cut completely, with checks and README note, before starting the vertical cut. A run that ends early should still leave a finished, verified 16:9 reel.

1. **Clock and data spike:** port the vclock, run the six smoke cases in §5.1, cache fonts and prove the neutralised `mailto:` hand-off. Fix until they pass or take the §5.1 fallbacks.
2. **Fixtures:** `npm run fixtures`, font/asset cache, storage seeding and seeded `Math.random`.
3. **16:9 shots:** TITLE, H, P, S, AB, T, C, C2, F, E (film page changes as separate shots if the view transition is unreliable). View each `--sheet`; re-take any shot with dead frames, critter fallbacks, hidden cards or an unscripted loop.
4. **Compositor:** segments, cameras, the five transition modes and the overlays (title, cursor, captions, end card). View the `--beats` sheet and a `--range` sheet around every cut; fix what's wrong.
5. **Score:** `npm run audio`. You can't listen, so verify with numbers: render a quick low-res mux; check sync with check 9 (events against `meta.json` and cut times); check loudness with check 10 (`ebur128`).
6. **Master and web encodes,** with checks 1–3 and 8–10 on 16:9. Update the README note now, so the 16:9 deliverable is complete.
7. **Vertical:** shots, layout, encode and cover, then every check on 9:16.
8. **Final checks and report:** checks 4–7, 11 and 12 across everything, then the §13 report.

## 13. Final report
Report:
- what shipped, with the paths and sizes of every output;
- the final timeline as built, with any deviations from §6 and why;
- whether the cross-document paw view transition was filmed in-app or replaced by the compositor, and why;
- every fallback you took (which check failed, what you tried, what you shipped instead), plus anything from §6 that was cut;
- the vclock changes and anything that still needed a workaround;
- the measured numbers: durations, bitrates, sizes, LUFS, true peak, render and capture times;
- what you could not verify;
- anything in the site you noticed that would make a better shot but would need a site change. Don't make that change.
