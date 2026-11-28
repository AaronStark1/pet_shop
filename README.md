# Pet Pals

A six-page static site for a family-run pet shop: sixteen companions across four families, services, our story, pet-parent stories and a contact form. No build step: serve the repo root (`python3 -m http.server 8765`) and open `http://localhost:8765/`.

[![▶ Watch the 45-second reel](docs/reel/pet-pals-reel-thumb.jpg)](docs/reel/pet-pals-reel-web.mp4)

**[▶ Watch the 45-second reel](docs/reel/pet-pals-reel-web.mp4)**

## Reel

A 45-second showcase, "from hello to forever home", in three cuts in [`docs/reel/`](docs/reel/): the 1920×1080 60 fps master (`pet-pals-reel.mp4`), the 1280×720 README cut (`pet-pals-reel-web.mp4`), a 1080×1920 vertical cut for social (`pet-pals-reel-vertical.mp4`), a poster (`pet-pals-reel-thumb.jpg`) and a vertical cover (`pet-pals-reel-vertical-cover.jpg`). It is built by [`tools/showreel/`](tools/showreel/): the site is filmed frame by frame under a virtual clock (Playwright), composed in a WebGL page with the site's own transitions (the paw mask, bubbles, hearts and paws, the fishbowl, a paw parade), and scored with a synthesised toy-shop music box.

To re-render, serve the site on `:8765`, then in `tools/showreel/`: `npm install`, `npm run fixtures` (caches the fonts once), `npm run smoke`, `npm run capture` and `npm run render` (add `-- --aspect 9x16` to `capture` and `render` for the vertical cut).

*Filmed from the running site. Fonts are cached locally, catalogue data and copy are the site's own, and the contact form's mail hand-off is neutralised in capture. No message is sent.*
