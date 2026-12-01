<div align="center">

<img src="images/logo.svg" width="72" height="72" alt="" />

# Pet Pals

**— Best friends for every family —**

A six-page site for a family-run pet shop, open since 2010.<br />
Sixteen companions across four families, four services, and a cast of SVG critters that blink, wag, hop and peek.

![HTML: 6 pages](https://img.shields.io/badge/HTML-6_pages-2D4D8A?style=flat-square&labelColor=FBCB5B)
![CSS: one stylesheet](https://img.shields.io/badge/CSS-one_stylesheet-2D4D8A?style=flat-square&labelColor=FBCB5B)
![JavaScript: vanilla](https://img.shields.io/badge/JavaScript-vanilla-2D4D8A?style=flat-square&labelColor=FBCB5B)
![Build step: none](https://img.shields.io/badge/build_step-none-5E76C5?style=flat-square&labelColor=FBCB5B)
![View Transitions: paw wipe](https://img.shields.io/badge/View_Transitions-paw_wipe-5E76C5?style=flat-square&labelColor=FBCB5B)
![Reel: Playwright and WebGL](https://img.shields.io/badge/reel-Playwright_%2B_WebGL-17233D?style=flat-square&labelColor=FBCB5B)

<br />

<a href="docs/reel/pet-pals-reel-web.mp4"><img src="docs/reel/pet-pals-reel.gif" width="100%" alt="The 45-second Pet Pals reel: a paw-print window opens on the title card, the home hero pops in and the mascot pup hops, the catalogue filters to cats and searches, Services, About and Testimonials go by under paw wipes, the contact form is filled in, the footer critters play, and the end card returns to the hero" /></a>

**[▶ Watch it with sound](docs/reel/pet-pals-reel-web.mp4)**<br />
<sub>The GIF above is the whole 45-second reel, silent. It also comes as a <a href="docs/reel/pet-pals-reel.mp4">1080p60 master</a> and a <a href="docs/reel/pet-pals-reel-vertical.mp4">vertical 9:16 cut</a>, scored with a toy-shop music box. See <a href="#reel">Reel</a>.</sub>

<br />

<a href="#home">Home</a> &nbsp;·&nbsp;
<a href="#pets">Pets</a> &nbsp;·&nbsp;
<a href="#services">Services</a> &nbsp;·&nbsp;
<a href="#about">About</a> &nbsp;·&nbsp;
<a href="#testimonials">Testimonials</a> &nbsp;·&nbsp;
<a href="#contact">Contact</a> &nbsp;·&nbsp;
<a href="#theme">Theme</a> &nbsp;·&nbsp;
<a href="#reel">Reel</a> &nbsp;·&nbsp;
<a href="#run-it">Run it</a>

</div>

---

## Home

<img src="docs/preview/home.jpg" alt="The home hero: the PET PALS wordmark, a Golden Retriever featured-pal card and a Spa day card floating either side, and three panels below with the cat, the mascot pup on a blue arch, and the bunny" width="100%" />

One screen-high hero on the signature yellow. The **PET PALS** wordmark pops in
word by word over its coral, yellow and periwinkle drop layers. A featured pal (the
Golden Retriever, ₹25,000) and a *Spa day* card slide in from either side, and three
panels rise from the bottom edge: the cat with **16 companions across 4 families**,
the mascot pup on a brand-blue arch, and the bunny with **Family-run since 2010**.

- **The pup** breathes, leans toward your pointer, and hops with a burst of hearts and paws when you click it. Click it five times for paw confetti.
- **The marquee** below the hero speeds up while you scroll and pauses when you hover over it.
- **Featured companions**: a cat peeks over each card as it scrolls into view, and again on hover or focus.
- **Every page** has a slim scroll-progress bar under the navbar, with a tiny pup trotting along it, and a back-to-top ball.

## Pets

<img src="docs/preview/pets.jpg" alt="The catalogue filtered to Cats: Persian, Siamese (favourited), British Shorthair and Bengal, with the filter pills showing a count of 1 under Favourites and a badge on the navbar heart" width="100%" />

The catalogue: sixteen companions in four families. Each card has a photo, a short
description, a price, an *Adopt* button and an *Info* link to a breed guide. On
desktop, cards tilt toward the pointer, and each one carries its family's critter in
the corner.

| Input | Action |
| --- | --- |
| Filter pills | All, Dogs, Cats, Bunnies, Aquatic and Favourites, each with a live count. Cards glide to their new places (FLIP) instead of jumping |
| Search | Live, across names and descriptions. Nothing matches? A sleeping pup turns up instead |
| Sort | Featured order, price low to high or high to low, or name A to Z |
| ♡ on a card | Adds it to Favourites with a pop of hearts. Favourites are kept in `localStorage`, and the navbar heart counts them |
| *Adopt* | Opens the contact form with the pet and *Adoption* already filled in |
| Deep links | `pets.html#dogs`, `#cats`, `#bunnies`, `#aquatic` and `#favourites` |

## Services

<img src="docs/preview/services.jpg" alt="Services hero on pastel sky: OUR PET SERVICES, a pup in a bathtub with bubbles, and the first service card, Pet Grooming" width="100%" />

**Our Pet Services** on pastel sky, with a pup in a bubble bath. Four services follow:
Pet Grooming, Veterinary Care, Pet Training and Aquarium Cleaning. Each has a button (*Book grooming*, *Ask about vet care*, *Book training*,
*Book a clean*) that opens the contact form with that inquiry selected.

## About

<img src="docs/preview/about.jpg" alt="Meet Our Pet Team: Barnaby, Cleo, Pip and Milo, with their job titles" width="100%" />

The story since 2010, the Ethical Breeding Standard and Vet Certified Care, then
**the furry board of directors**: Barnaby (Head of Tail Wags), Cleo (Quality &
Sunbeam Inspector), Pip (Front Door Security) and Milo (Grooming Consultant). It
closes with **Our Commitment**: nutrition specialists, vet-approved grooming,
cruelty-free products and local shelter support.

## Testimonials

<img src="docs/preview/testimonials.jpg" alt="Happy Pet Parents: a large featured quote from Emma Rodriguez and two smaller quotes from Ravi Menon and Gustave Francis, each marked Verified Pet Parent" width="100%" />

**Happy Pet Parents**: one large featured quote and two smaller ones, with the key
phrase in each highlighted. As each card scrolls into view, its five stars fill in
gold one at a time, with a twinkle.

## Contact

<img src="docs/preview/contact.jpg" alt="The contact form, with a cat perched on its top edge and Ava Paw typed into Full Name, next to the Visit Us, Store Hours and Emergency Hotline cards" width="100%" />

A cat perches on the form and watches your pointer and whichever field you are in.
Submitting with required fields empty makes them shake. A valid message makes the cat
hold up an envelope, throws paw confetti, and then opens your own mail app with the
message filled in (`mailto:`), so nothing is sent from the site. Next to the form are
the address, store hours and an emergency hotline, and below it is a map with a
branded loading state and an *Open in Google Maps* link.

Links from other pages pre-fill the form: `contact.html?service=grooming&pet=Siamese`.

## Around the shop

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/featured.jpg" alt="Featured companions: Cat, Dog, Fish and Bunny cards with prices, a cat peeking over each" width="420" />
      <p align="center"><sub><b>FEATURED COMPANIONS</b> · four families, a cat peeking over each</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/empty.jpg" alt="An empty search: a sleeping pup with floating Zzz above No companions found and a Reset All Filters button" width="420" />
      <p align="center"><sub><b>NO COMPANIONS FOUND</b> · the sleeping pup when nothing matches</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/footer.jpg" alt="The footer stage on dark slate: a sleeping pup, a dog and a cat with a ball, and a goldfish bowl, under the site links" width="420" />
      <p align="center"><sub><b>THE FOOTER STAGE</b> · tap a critter; a bunny hops by every ~12 s</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/mobile.jpg" alt="Three phone screens: the home hero, the Bunnies catalogue, and the contact form with its cat" width="420" />
      <p align="center"><sub><b>ON A PHONE</b> · the same shop, with a focus-trapped drawer</sub></p>
    </td>
  </tr>
</table>

## Theme

A cosy toy shop crossed with a boutique: the hero yellow, brand-blue ink and hard
shadows, coral for anything you can press or buy, and soft washes behind each page.

<img src="docs/preview/palette.svg" alt="Palette. Signature: yellow #FBCB5B (the hero), brand blue #2D4D8A (ink and shadows), coral pop #FF624F (CTAs and prices), periwinkle #5E76C5, sky blue #89CFF0, terracotta #CE865E. Washes and neutrals: canvas #FFFDF5, white #FFFFFF, dark slate #17233D, butter #FFF1C9, sky wash #E4F4FC, peach wash #FBE6DA" width="100%" />

| Element | In the app |
| --- | --- |
| **Type** | [Titan One](https://fonts.google.com/specimen/Titan+One) (self-hosted) for the wordmark and page titles, [Fredoka](https://fonts.google.com/specimen/Fredoka) for headings, and [Inter](https://fonts.google.com/specimen/Inter) for body text |
| **Shape** | 3 px brand-blue borders, hard offset shadows (3, 5 and 8 px), radii of 12, 20 and 28 px, and pills. Text on coral is always dark slate, never white |
| **Critters** | A pup, cat, bunny and goldfish drawn as inline SVG with named parts (eyes, lids, ears, tails), so each part can blink, twitch, wag or blow bubbles on its own |
| **Motion** | `--ease-out: cubic-bezier(.16, 1, .3, 1)` and `--ease-spring: cubic-bezier(.34, 1.56, .64, 1)`, with durations of 150 to 1000 ms. Ambient loops pause offscreen and in hidden tabs |
| **Page transitions** | Cross-document View Transitions: a 760 ms paw-shaped mask wipes to the next page while the header stays put. Browsers without support just navigate |
| **Reduced motion** | `prefers-reduced-motion` turns off loops, tilt, particles, entrances and the wipe, and shows every scroll reveal straight away |

The tokens live in [`index.css`](index.css) (`:root`). [`PROMPT_FABLE_REVAMP_V2.md`](PROMPT_FABLE_REVAMP_V2.md)
is the design brief the current look was built from.

## Reel

A 45-second showcase, *from hello to forever home*. It is filmed from the running
site and walks through all six pages in order: the title card, the home hero, the
catalogue, Services, About and Testimonials, the contact form, the footer stage and
the end card. It lives in [`docs/reel/`](docs/reel/):

| File | Cut |
| --- | --- |
| [`pet-pals-reel.mp4`](docs/reel/pet-pals-reel.mp4) | 16:9 master, 1920×1080, 60 fps |
| [`pet-pals-reel-web.mp4`](docs/reel/pet-pals-reel-web.mp4) | 1280×720, 30 fps (linked above) |
| [`pet-pals-reel-vertical.mp4`](docs/reel/pet-pals-reel-vertical.mp4) | 9:16, 1080×1920, 30 fps, filmed on the phone layout with touch |
| [`pet-pals-reel.gif`](docs/reel/pet-pals-reel.gif) | the whole reel as a silent GIF, 720×405, 10 fps (the one at the top) |
| `pet-pals-reel-thumb.jpg`, `…-vertical-cover.jpg` | the posters |

[`tools/showreel/`](tools/showreel/) films the site frame by frame under a virtual
clock (Playwright). A WebGL page then composes the shots with the site's own
transitions (the paw mask, bubbles, hearts and paws, the fishbowl, a paw parade) and
scores them with a synthesised toy-shop music box. The beats, cuts, clicks and
keystrokes are listed in [`timeline.mjs`](tools/showreel/timeline.mjs), and
[`docs/prompts/reel.md`](docs/prompts/reel.md) is the brief. To re-render, serve the
site on `:8765`, then:

```bash
cd tools/showreel && npm install
npm run fixtures                       # once: caches the fonts
npm run smoke                          # prove the virtual clock on this site
npm run capture && npm run render      # the 16:9 master and the web cut
npm run capture -- --aspect 9x16       # the vertical cut's shots, then:
npm run render -- --aspect 9x16
npm run preview                        # the README stills (docs/preview/) and the GIF
```

*Filmed from the running site. The fonts are cached locally, the catalogue data and
copy are the site's own, and the contact form's hand-off to your mail app is switched
off during capture, so no message is sent.*

---

## Run it

There's no build step and nothing to install. Serve the repo root over HTTP and open it:

```bash
python3 -m http.server 8765
# then open http://localhost:8765/
```

Use a server rather than opening the files directly: over `file://` the browser
blocks the self-hosted display font.

## Under the hood

| Path | What it is |
| --- | --- |
| `index.html`, `pets.html`, `services.html`, `about.html`, `testimonials.html`, `contact.html` | The six pages. Each shares the header, the focus-trapped mobile drawer and the footer, and has a skip link. The home page carries `PetStore` JSON-LD |
| [`index.css`](index.css) | Every style: tokens, components, critter keyframes, the view-transition wipe and the reduced-motion overrides |
| [`motion.js`](motion.js) | `window.PetMotion`: scroll reveals, FLIP, particle bursts and confetti, pointer tilt, and the loop pauser |
| [`main.js`](main.js) | Drawer, photo fallbacks, favourites, the catalogue, the contact form and its pre-fill, the map, scroll progress, the footer stage and the mascot |
| [`fonts/`](fonts/), [`images/`](images/) | Titan One (woff2), the SVG logo, the mascot and illustrations, and pet photos in `images/pets/` |
| [`tools/showreel/`](tools/showreel/) | The reel pipeline, and `preview.mjs` for the README media |

Pet photos are from [Unsplash](https://unsplash.com/license), credited in HTML comments
next to where they are used. Titan One, Fredoka and Inter are all under the SIL Open
Font License.
