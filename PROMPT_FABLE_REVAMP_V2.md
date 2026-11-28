# Pet Pals — UI Revamp v2: adorable, premium, same colours

You're picking up the **Pet Pals** site in this repo: six static pages (`index`, `pets`, `services`, `about`, `testimonials`, `contact`), one stylesheet (`index.css`), and one script (`main.js`). A previous revamp, described in `PROMPT_FABLE_REVAMP.md`, gave it a retro, tactile neo-brutalist look. That look has a strong identity. The execution has layout bugs, though, and it feels static and a bit flat.

**Your job:** fix the UI problems listed below and lift the whole site to something that feels *adorable and premium*. That means lots of cute animal character animation, delightful interactions, and smooth transitions, held together with restraint so it reads as polished rather than busy. **The colour palette must not change.**

---

## 1. Hard constraints

1. **Colours are fixed.** Use only these tokens, which are already in `index.css` `:root`:

   | Token | Hex | Role |
   |---|---|---|
   | `--color-hero-bg` | `#FBCB5B` | Signature golden yellow |
   | `--color-canvas-light` | `#FFFDF5` | Page background |
   | `--color-brand-blue` | `#2D4D8A` | Primary ink, borders, shadows |
   | `--color-accent-blue` | `#5E76C5` | Periwinkle accent |
   | `--color-sky-blue` | `#89CFF0` | Pastel sky |
   | `--color-terracotta` | `#CE865E` | Warm accent |
   | `--color-coral-pop` | `#FF624F` | Energy / CTAs / prices |
   | `--color-pure-white` | `#FFFFFF` | |
   | `--color-dark-slate` | `#17233D` | Text, footer |
   | `--color-butter` / `--color-sky-wash` / `--color-peach-wash` | `#FFF1C9` / `#E4F4FC` / `#FBE6DA` | Existing washes |

   You may derive tints and shades from these with `color-mix()` or `rgba()`. Don't introduce new hues; the existing status green `#2FA36B` dot is the only exception. Text on coral is always `--color-dark-slate`, never white, because white on `#FF624F` fails contrast.
2. **Same stack.** Keep vanilla HTML, CSS and JS with no build step, no framework, no Tailwind, and no npm runtime dependencies. You may split CSS or JS into a few more files if that keeps things organised, such as `motion.js` or `critters.svg`. All animation should be CSS keyframes, transitions, the Web Animations API, or inline SVG. Don't add Lottie, GSAP, or other CDN animation libraries.
3. **Preserve behaviour and content:**
   - All internal links, including the category deep links `pets.html#dogs|#cats|#bunnies|#aquatic`.
   - Every pet's name, price, description, and external "Info" link (The Spruce Pets and others).
   - The contact form's field names, the `mailto:` hand-off, and the URL pre-fill (`contact.html?service=…&pet=…`).
   - The catalog's filter, search, sort, and empty-state logic. Restyle it and extend it, but don't break it.
   - The Schema.org JSON-LD, skip link, ARIA labelling, and focus-trapped mobile drawer.
4. **Don't invent facts.** Don't add fake stats like "98K+ customers", new reviews, reviewer names, or certifications that aren't already on the site. You can reuse real facts: since 2010, 16 companions across 4 families, the 4 services, and the existing 5-star reviews.
5. **Use your own assets.** The inspiration below comes from another brand ("CozyPaws"). Take its *composition and motion* only. Never use its name, copy, or asset URLs.

---

## 2. Before you change anything

- Serve the site over HTTP: `python3 -m http.server 8765`. Opening it via `file://` blocks the self-hosted font with a CORS error, so screenshots there are misleading.
- Python Playwright and Chromium are installed. Take **baseline screenshots** of all six pages at **375, 820, and 1440px** wide, both above-the-fold and full-page. Scroll through each page first so the reveal animations fire. Keep the baselines for before/after comparison.
- Create a branch `ui-revamp-v2` and commit in logical chunks. Don't push.

---

## 3. Verified UI bugs to fix

These bugs were all observed in screenshots of the current build at 375, 820, and 1440px. Each one must be gone when you finish.

**Global**
- **G1 — Display font is broken.** *Bamboly Demo* renders **V as U** and **N as a split, reversed glyph**. The marquee reads "UET APPROUED · ADOPT LOUE · FOREUER HOMES", the services title reads "OUR PET SERUICES", and "CONTACT" and "PARENTS" look misspelled. It's also a demo font. Replace it with a complete, OFL-licensed chunky display face such as **Titan One** or **Lilita One**, self-hosted as woff2 in `fonts/` with `font-display: swap` and a preload. Render all of A–Z, 0–9, and ₹ in the new font, check that they're correct, and update the footer font credit to match.
- **G2 — Emoji used as UI icons.** 🐶 🛁 🩺 🐾 🌱 ❤️ in promise cards, commitment tiles, chips, buttons, and filter pills render differently on every OS and look tiny in their 52px circles. Replace them with one consistent **inline SVG icon sprite** in the brand style: 2.5–3px `--color-brand-blue` strokes, rounded caps, and flat palette fills.
- **G3 — Hotlinked images.** The logo and favicon come from `cdn-icons-png.flaticon.com`. About 30 pet and service photos are hotlinked from ~15 third-party hosts. The **Persian** photo (`premiumpethouse.com`) already fails with an SSL error and shows the "Photo coming soon" placeholder. Make the logo a local SVG. For failing photos and those from stock sites (istockphoto, dreamstime, depositphotos, gstatic thumbnails, pinimg, and similar), swap in Unsplash photos, which the Unsplash licence allows. Save them locally under `images/pets/` at about 800px and record the credits in an HTML comment. If you can't download, keep the hotlinks and make the fallback placeholder a cute critter illustration.
- **G4 — Tap targets.** The catalog "Adopt 🐾" buttons are 38px tall and the footer "Web Fonts" link is 17px. Everything tappable must be at least 44×44px.

**Home (`index.html`)**
- **H1 — Side words collide and clip.** The kinetic CUDDLE / NURTURE / PLAYFUL / WHISKERS and LOYALTY / BOUNCY / PURRFECT / UNLEASH columns overlap the "PET PALS" title: CUDDLE runs through "PE" and LOYALTY through "LS". They're clipped by the viewport at every width ("URTURE", "UNLEA", and on mobile "UDDLE", "BOUN"). At 35% opacity, brand blue over yellow turns a muddy khaki. **Remove this effect**; the new hero below replaces it.
- **H2 — Mascot hides the title.** On desktop the pup's head covers the middle of "PET PALS", so the wordmark doesn't read as a word. On tablet and mobile the mascot fills about 60% of the screen and leaves dead space above it.
- **H3 — "PRICE" label misplaced.** On Featured cards the "PRICE" eyebrow sits above the *pet name*, not above the price.
- **H4 — Too much scrolling on mobile.** Featured cards stack as four full-width squares, about 1,600px of scrolling. Use a 2-column grid or a swipeable scroll-snap row with peeking edges.

**Inner page heroes (all five)**
- **P1 — Shapes overlap text.** The decorative coral and periwinkle circles overlap the lead text on mobile; on `pets.html` the blue circle cuts into "for a forever home". Every inner hero is the same yellow block with two circles. Keep decoration out of text areas and give each page its own identity (see §6).

**Pets (`pets.html`)**
- **C1 — Ragged card footers.** The price pill is on its own row in most cards but inline with Adopt/Info in Aquatic. CTAs aren't pinned to the card bottom, so each row ends unevenly. Use one fixed structure: media → name + description → footer pinned to the bottom with the price on the left and the actions on the right.
- **C2 — Mobile filter row.** The filter pills run off the right edge with no hint that they scroll, and the sort select floats centred on its own row. Make it a scroll-snap row with edge fades, and lay out search and sort neatly.
- **C3 — Badges cover photos.** The "Ethically bred" and "Available" chips sit on top of the photos' focal area. Tidy them, for example into a single compact chip row or onto a frosted strip.

**Services (`services.html`)**
- **S1 — Watermark numbers collide.** On the left-aligned cards, the "02" and "04" watermarks sit directly behind the eyebrow chip and title. Move the numbers so they never sit behind text.
- **S2 — Repetitive layout.** Four structurally identical cards in a row make the page monotonous. Give each service its own vignette or character moment.

**About (`about.html`)**
- **A1 — Dead space.** The "2010" watermark leaves a large empty area at the top of the Our Story card.
- **A2 — Illegible team names.** Barnaby, Cleo, Pip, and Milo are set in the display font at about 16px. Use the heading font.
- **A3 — Empty commitment tiles.** The four Commitment tiles are yellow boxes with only a title and a tiny emoji. Give them an SVG icon and a one-line description drawn from existing site claims.

**Testimonials (`testimonials.html`)**
- **T1 — Copy errors.** The first quote says "PetShop" instead of "Pet Pals". Every `<mark>` highlight includes the leading space before its first word.
- **T2 — Thin, uneven page.** The cards have different heights, and the page is only a hero, three cards, and a CTA. Make it feel richer through layout and motion, for example one large featured quote plus two, animated stars, or avatar moments. Don't add reviews.

**Contact (`contact.html`)**
- **K1 — Unbalanced columns.** On desktop the form column ends about 350px above the left column, leaving a big blank area. Rebalance the layout, for example with a sticky form card, or with form and hours side by side and the map full-width below.
- **K2 — Blank map.** The map iframe shows as a blank pale-blue box until it loads. Add a branded loading state and an "Open in Google Maps" link.

---

## 4. Design direction

- **Mood:** a cosy toy shop crossed with a premium boutique. Keep the tactile DNA: 3px brand-blue borders, hard offset shadows, pills, and generous radii. Refine it with more whitespace, fewer competing elements per viewport, one radius scale, one shadow scale, and clear type hierarchy. Premium comes from consistency and restraint; cute comes from the characters.
- **Type:** the new display face for wordmarks and page titles, Fredoka for headings, and Inter for body text. Consider folding Poppins labels into Fredoka or Inter so there are fewer families. Use `clamp()` for fluid sizes throughout.
- **Critter library (the heart of this revamp).** Build a small cast of **inline SVG characters** that match the existing card illustrations (`images/*-card.jpg`): thick dark outlines, flat fills, round friendly shapes, and palette colours only. The cast:
  - a pup, a cat, a bunny, and a goldfish
  - paw prints, hearts, bubbles, and sparkles

  Build each character with **named parts** (`.eye`, `.lid`, `.ear-l`, `.tail`, `.nose`, and so on) so the parts can animate on their own: blink, ear twitch, tail wag, nose wiggle, hop, and bubble. Keep them in one sprite or `<template>` set and reuse them across pages. These characters are what make the site feel alive.

---

## 5. Home hero: rebuild using the inspiration's composition

Replace the 120vh sticky stage with a **single 100svh hero** (min-height ≈ 640px) that doesn't hijack scrolling. Translate the reference like this:

| Reference (CozyPaws) | Pet Pals |
|---|---|
| Mint `#EFFDF0` background | `--color-hero-bg` hero, `--color-canvas-light` page |
| Dark green `#1a3d1a` | `--color-brand-blue` |
| Hover green `#2a5a2a` | `--color-dark-slate` |
| Orange `#E86A10` | `--color-coral-pop` (dark-slate text) |
| DM Serif Display heading | The new display face: the stacked "PET PALS" wordmark with its coral, yellow, and periwinkle drop layers |
| React, Tailwind, Lucide | Vanilla HTML/CSS/JS and your SVG icon sprite |
| Their image URLs | Local `images/` files only |

**Layout, desktop (≥1024px):**
- **Title** centred at the top. Each word does a *word-pop* entrance. The **entire wordmark stays readable**, and nothing overlaps it.
- **Left floating card:** a real featured pet from the catalog, with its photo, name, price, and a round arrow button linking to its category. It gets a gentle float loop and tilts on hover.
- **Right floating card:** a "Spa day" card linking to `services.html`, with a bathing-critter vignette and drifting bubbles in place of the reference's video card.
- **Bottom row of three panels**, flush with the bottom edge:
  - Left panel: the cat illustration with a "16 companions" stat and a pet-thumbnail avatar stack.
  - Centre panel, the tallest: the **mascot pup** (`images/mascot-pup.png`) on a brand-blue arch, with "Best friends for every family" and a coral "Meet the pets →" pill.
  - Right panel: the bunny illustration with a "Family-run since 2010 ★" stat.
  - **Acceptance:** at every width ≥375px, the mascot's ears stay below the wordmark's baseline.
- **Header:** add a **favourites heart button with a count badge**, like the reference's badge style, beside the Contact CTA.

**Tablet:** the same composition, scaled down. **Mobile:** title, tagline, and CTA first; then the two cards side by side; then a stats row; then the panels.

**Marquee:** keep the ticker, but move it out of the hero to sit as a band below it. Use the fixed font, pause it on hover, and turn the dot separators into slowly rotating paw icons.

**Entrance choreography**, adapted from the reference. Every keyframe uses `animation-fill-mode: both`.

| Step | What | Delay |
|---|---|---|
| 1 | Header fades in | 100–300ms |
| 2 | Wordmark words pop: `translateY(60px) scale(.7) rotate(-4deg) blur(8px)` → overshoot → settle, `cubic-bezier(.34,1.56,.64,1)`, 0.9s | 200–600ms stagger |
| 3 | Side cards slide in from their sides, `cubic-bezier(.16,1,.3,1)`, 0.8s | 600–700ms |
| 4 | Bottom panels *photo-reveal* upward (`translateY(80px) scale(1.02)` → none, 1.1s), centre first | 600–900ms |
| 5 | Overlay stats and CTA pop in; the mascot does one happy hop | 1000–1200ms |

---

## 6. Cute motion and interaction catalogue

### Must-haves

1. **Mascot pup.** An idle breathe and bob loop (about 5s, 2–3px). On fine pointers it tilts gently toward the cursor (≤6°). On click or tap it does a happy hop and a burst of hearts and paws. Clicking it five times triggers a paw-confetti easter egg.
2. **Peeking critters.** A cat peeks over the top edge of CTA bands and featured cards on hover or focus: ears, then eyes, then a blink, then it ducks back down. Pup paws hook over section dividers as they scroll into view.
3. **Scroll progress.** A slim bar under the navbar where a tiny pup trots along as the page scrolls.
4. **Pet cards.** On hover-capable devices, a 3D tilt toward the pointer (≤6°, with perspective), a 1.04 photo zoom, and a soft glint sweep. A small category critter in the corner reacts: the dog wags, the cat twitches an ear, the bunny wiggles its nose, and the fish blows bubbles.
5. **Favourites.** A heart toggle on every pet card. Toggling it plays a pop and a burst of 6–8 heart or paw particles. Favourites persist in `localStorage`, wrapped in try/catch so the page still works without it. The navbar badge updates with a bounce, and a **"Favourites" filter pill** joins the catalog filters.
6. **Catalog filtering and sorting** animate with **FLIP**, so cards glide to their new positions instead of jumping. Each filter pill's icon does its animal's move on hover or when active.
7. **Empty search state.** A sleeping pup with floating "Zzz" and a friendly hint.
8. **Buttons.** A tactile squish on press (scale 0.96, with the shadow collapsing) and a paw-stamp ripple from the press point. Arrows nudge on hover.
9. **Scroll reveals with variety.** Word-pop for section headings, a staggered rise for card grids, and photo-reveal for images. Don't use one fade-up for everything.
10. **Testimonials.** Stars fill in one by one with a twinkle when they enter the viewport, and avatars do a tiny bounce.
11. **Contact.** A cat perches on the form card, and its eyes follow the focused field or the pointer. An invalid field gets a gentle shake (3 cycles, 4px). A valid submit shows the cat holding up an envelope with a burst of paw confetti, followed by the existing `mailto:` hand-off.
12. **Page transitions.** Cross-document View Transitions: `@view-transition { navigation: auto; }`. The header persists through `view-transition-name`, and content does a soft rise and fade; an optional paw-shaped mask wipe is welcome. Treat this as progressive enhancement; browsers without support navigate normally.
13. **Inner heroes, each with a resident critter:**
    - Pets: all four animals peeking in a row.
    - Services: a pup in a bathtub with bubbles.
    - About: a pup and a cat beside a "since 2010" sign.
    - Testimonials: a cat hugging a star.
    - Contact: a pup with an envelope.
14. **Footer and back-to-top.** A bunny occasionally hops along the footer's top border (about every 12s, only while in view). The back-to-top button is a ball that bounces up.
15. **Mobile drawer.** Links stagger in, and a cat peeks up from the bottom of the drawer.

### Nice-to-haves (if time allows)

- A paw-print cursor trail inside the hero only, on `(pointer: fine)`.
- Marquee speed that responds to scroll velocity.
- A sticky, blurred catalog toolbar under the nav while browsing pets.

### Rules that keep it premium, not chaotic

- **Motion tokens:** `--ease-out: cubic-bezier(.16,1,.3,1)`, `--ease-spring: cubic-bezier(.34,1.56,.64,1)`, and durations of 150, 250, 400, 700, and 1000ms. Use them everywhere.
- **Ambient loops:** at most **one** visible per viewport, besides the marquee. Keep them low-amplitude and slow. Interactions can be bouncier than ambient motion.
- **Performance:** animate only `transform` and `opacity`, plus SVG attributes on small critters. Use `will-change` sparingly. **Pause loops when they're offscreen** (IntersectionObserver) and when `document.hidden`. Cap particle counts and remove particle nodes after they animate.
- **Accessibility:**
  - Decorative SVGs get `aria-hidden="true"`.
  - Nothing flashes faster than 3Hz.
  - Every hover effect also has a focus-visible equivalent.
  - Tilt and parallax only apply under `(hover: hover) and (pointer: fine)`.
- **`prefers-reduced-motion: reduce`:**
  - Turn off loops, tilt, parallax, particles, entrance choreography, and view-transition motion.
  - Keep state feedback, such as a favourite toggling, as an instant colour or opacity change.
  - Content must never stay hidden waiting for an animation.

---

## 7. How to work

1. Take the baseline screenshots (§2).
2. Build the foundations first: tokens (motion, radius, shadow), the font swap, the icon sprite, the critter library, and shared motion utilities in JS (reveal observer, FLIP helper, particle burst, pointer tilt, loop pauser).
3. Do **Home**, then **Pets**, then Services, About, Testimonials, and Contact.
4. After each page:
   - Screenshot it at 375, 820, and 1440px and compare with the baseline.
   - Tick off its bug IDs from §3.
   - Check `document.documentElement.scrollWidth === clientWidth` (no horizontal scroll).
   - Check for zero console errors; the Google Maps iframe is the only exception.
   - Run it once with reduced motion emulated.
   - Tab through it with the keyboard.
5. Write complete files. Never leave placeholders like `/* rest unchanged */`.

## 8. Done means

- [ ] Every bug in §3 (G1–G4, H1–H4, P1, C1–C3, S1–S2, A1–A3, T1–T2, K1–K2) is fixed, with before and after screenshots.
- [ ] Palette check: running `grep -oiE '#[0-9a-f]{3,8}\b' index.css` returns only the §1 token hexes and their derivatives.
- [ ] No horizontal scroll at 320, 375, 820, 1024, or 1440px.
- [ ] All six pages have at least one character moment, and the home page has the full hero choreography.
- [ ] Favourites, FLIP filtering, the contact critter, and page transitions all work. Filter, search, sort, deep links, and form pre-fill still work.
- [ ] Reduced motion produces a calm, fully readable site.
- [ ] Every interactive target is at least 44px and text meets WCAG AA contrast.
- [ ] Finish with a short report: what changed per page, which bugs were fixed, any trade-offs, and anything left undone.
