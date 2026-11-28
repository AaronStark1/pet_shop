/**
 * The 9:16 cut's shots: the same timeline.mjs (and the same WAV) filmed on the site's phone layout,
 * 432×768 at DSF 3 with touch input (isMobile, hasTouch), 90 subframes a second. Only the framing differs
 * from shots.mjs. Social platforms cover the top bar, the bottom 380 px and a right rail of a 1080×1920
 * frame, so every tap and every line of type is kept inside x 64–1016, y 220–1540 of the output (page
 * x 26–406, y 88–616 at zoom 1):
 *  - the hero scrolls down to the mascot for the five taps (on the phone it sits below the first screen);
 *  - the catalog's pill row is the phone's scroll-snap row: it is swiped (scrolled) to reach Favourites and
 *    back for All; the page scrolls to the Siamese card for the heart;
 *  - Services, About and Testimonials are separate shots (the header links live in a drawer whose toggle sits
 *    in the platform's top bar), joined by the compositor's paw wipe at the same times as the 16:9 cut's
 *    real view transitions;
 *  - the contact page scrolls between the cat (who holds up the envelope) and the fields it watches;
 *  - the back-to-top ball sits in the platform's bottom bar on the phone, so this cut does not press it.
 * Hover-only effects (the cursor's paw trail, tilt, the services' vignettes, the cat following a pointer)
 * correctly do not appear on touch.
 */
import { T, CLICKS, KEYS, SAMPLE, edit } from "./timeline.mjs";
import { within, glide, burstValues } from "./lib/shot-helpers.mjs";

const { SEGMENTS } = edit("9x16");
const at = (id, reel) => Math.round((reel - SEGMENTS[id].from) * 1e6) / 1e6;
const dur = (id) => Math.round((SEGMENTS[id].to - SEGMENTS[id].from + 0.06) * 90) / 90;
const ats = (id, list) => (list ?? []).map((t) => at(id, t));
const keysOf = (id) => {
  const k = KEYS[id] ?? [];
  return {
    type: k.filter((s) => s.text !== undefined).map((s) => ({ at: at(id, s.at), text: s.text, every: 0 })),
    keys: k.filter((s) => s.key).map((s) => ({ at: at(id, s.at), key: s.key })),
  };
};
/** Piecewise scroll in reel seconds; values may be functions of ctx (read when the span starts); [t0, null] leaves the page alone. */
const plan = (id, spans, { hz = 0 } = {}) => (t, ctx) => {
  let y = null;
  for (const [t0, t1, a, b] of spans) {
    const s0 = at(id, t0);
    if (t < s0 - 1e-9) continue;
    if (t1 === null) { y = null; continue; }
    const A = typeof a === "function" ? a(ctx) : a, B = typeof b === "function" ? b(ctx) : b;
    y = glide(s0, at(id, t1), A, B, { hz })(t);
  }
  return y;
};
/** Taps: the pointer jumps to each target just before the press (a finger has no path). */
const taps = (id, list) => list.flatMap(([reel, to]) => [{ at: at(id, reel - 0.12), to }, { at: at(id, reel + 0.2), to: "hold" }]);

const heroAnchors = {
  wordmark: { sel: ".hero-title" },
  mascot: { sel: ".hero-mascot" },
  dish: { sel: ".hero-float--left .hero-card" },
  marquee: { sel: ".marquee" },
};

export const SHOTS = {
  /** The hero (first visit, the intro plays), down to the mascot for five taps, then a little scroll to the marquee. */
  H: {
    path: "/index.html",
    duration: dur("H"),
    scroll: plan("H", [[3.9, 4.5, 0, 420], [T.heroScroll[0], T.heroScroll[1], 420, 680]], { hz: 45 }),
    cursor: taps("H", T.mascotPresses.map((p) => [p, within(".hero-mascot", 0.5, 0.3)])),
    clicks: ats("H", CLICKS.H),
    rand: [
      { at: at("H", T.mascotPresses[0] - 0.02), values: burstValues(8, { life: 0.2 }) },
      { at: at("H", T.mascotPresses[1] - 0.02), values: burstValues(8, { life: 0, jitter: 0.62 }) },
      { at: at("H", T.mascotPresses[2] - 0.02), values: burstValues(8, { life: 0.3, jitter: 0.38 }) },
      { at: at("H", T.mascotPresses[3] - 0.02), values: burstValues(8, { life: 0.3, jitter: 0.56 }) },
      { at: at("H", T.mascotPresses[4] - 0.02), values: burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 }) },
    ],
    events: [{ at: at("H", CLICKS.H[4]) + 0.03, run: async (ctx) => ctx.mark("confetti", await ctx.js(() => document.querySelectorAll(".fx-particle").length)) }],
    anchors: heroAnchors,
    async verify(ctx, meta) {
      if (meta.marks.confetti < 38) throw new Error(`H (9:16): ${meta.marks.confetti} particles after the 5th tap`);
    },
  },

  /** The catalog on the phone: CATS, the Siamese heart, Favourites (the pill row swiped), All, the search, zzz, Reset. */
  P: {
    path: "/pets.html",
    duration: dur("P"),
    scroll: (t, ctx) =>
      plan("P", [
        [9.55, 9.95, 0, 330],
        [11.2, 11.9, 330, (c) => c.vars.siameseY ?? 330],
        [12.9, 13.3, (c) => c.vars.siameseY ?? 330, 330],
      ])(t, ctx),
    hscroll: (t, ctx) => {
      const max = ctx.vars.pillMax;
      if (max === undefined) return null;
      const out = glide(at("P", 13.0), at("P", 13.35), 0, max)(t);
      const back = glide(at("P", 14.5), at("P", 14.85), max, 0)(t);
      if (t < at("P", 13.0)) return null;
      return { selector: ".filter-bar", left: t < at("P", 14.5) ? out : back };
    },
    cursor: taps("P", [
      [T.cats, within('.filter-pill[data-filter="cats"]', 0.3, 0.5)],
      [T.siameseHeart, within('.fav-btn[data-fav="Siamese"]', 0.5, 0.5)],
      [T.favourites, within('.filter-pill[data-filter="favourites"]', 0.5, 0.5)],
      [T.all, within('.filter-pill[data-filter="all"]', 0.5, 0.5)],
      [T.searchFocus, within("#pet-search", 0.4, 0.5)],
      [T.reset, within("#reset-filters-btn", 0.5, 0.5)],
    ]),
    clicks: ats("P", CLICKS.P),
    rand: [{ at: at("P", T.siameseHeart - 0.02), values: burstValues(7, { life: 0.25, reach: [0.6, 0.9] }) }],
    ...keysOf("P"),
    events: [
      { at: at("P", 11.1), run: async (ctx) => { ctx.vars.siameseY = Math.round((await ctx.docRect('.pet-card[data-name="Siamese"]')).y - 220); ctx.mark("siameseY", ctx.vars.siameseY); } },
      { at: at("P", 12.95), run: async (ctx) => { ctx.vars.pillMax = await ctx.js(() => { const b = document.querySelector(".filter-bar"); return b.scrollWidth - b.clientWidth; }); ctx.mark("pillMax", ctx.vars.pillMax); } },
      { at: at("P", CLICKS.P[2]) + 0.5, run: async (ctx) => ctx.mark("favourites", await ctx.js(() => [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).map((c) => c.dataset.name))) },
      { at: at("P", T.search + 0.95), run: async (ctx) => ctx.mark("search", await ctx.js(() => [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).map((c) => c.dataset.name))) },
    ],
    anchors: {
      pills: { sel: ".filter-bar" },
      cats: { sel: '.filter-pill[data-filter="cats"]' },
      siamese: { sel: '.pet-card[data-name="Siamese"]' },
      heart: { sel: '.fav-btn[data-fav="Siamese"]' },
      search: { sel: "#pet-search" },
      empty: { sel: "#no-pets-found" },
    },
    async verify(ctx, meta) {
      if (meta.marks.favourites?.join() !== "Siamese") throw new Error(`P (9:16): FAVOURITES showed ${meta.marks.favourites}`);
      if (meta.marks.search?.join() !== "Creme d'Argent,Blanc de Hotot,Alaskan") throw new Error(`P (9:16): search showed ${meta.marks.search}`);
      const n = await ctx.js(() => [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).length);
      if (n !== 16) throw new Error(`P (9:16): ${n} cards after Reset`);
    },
  },

  /** Services: the four real services, one after another. */
  S: {
    path: "/services.html",
    duration: dur("S"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    scroll: plan("S", [[18.6, 19.0, 0, 420], [19.3, 19.75, 420, 1120], [20.05, 20.5, 1120, 1820], [20.8, 21.25, 1820, 2520]]),
    anchors: { title: { sel: ".page-title" }, service1: { sel: ".service-row--01" }, service4: { sel: ".service-row--04" } },
  },

  /** About: the story and its 2010 badge, the pup that hooks its paws over the team section (24.0), the team. */
  AB: {
    path: "/about.html",
    duration: dur("AB"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    // the story, then the team (the pup hooks its paws over the section's edge, Barnaby, then Cleo); the phone's
    // About page is 6,300 px tall, so the commitments further down are left out of this cut rather than flown past
    scroll: plan("AB", [[22.6, 23.0, 0, 380], [23.3, 23.9, 380, 1640], [24.6, 25.15, 1640, 2440]]),
    anchors: { story: { sel: ".bento-story" }, team: { sel: ".team-grid" }, peek: { sel: ".about-team .peek--divider" } },
  },

  /** Testimonials: the featured quote, the stars filling, the buddy's hearts, the other two cards. */
  T: {
    path: "/testimonials.html",
    duration: dur("T"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    scroll: plan("T", [[26.4, 26.95, 0, 380], [27.9, 28.4, 380, 760]]),
    anchors: { feature: { sel: ".testimonial-card--feature" }, quote: { sel: ".testimonial-card--feature blockquote" }, buddy: { sel: ".t-buddy" } },
  },

  /** Contact on the phone: a tap into Full Name, Enter on the empty form, the note, Enter: envelope, confetti, status. */
  C: {
    path: "/contact.html",
    duration: dur("C"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    async prepare(ctx) {
      await ctx.scrollTo(220);
      await ctx.preroll(1.6);
    },
    scroll: plan("C", [[32.1, 32.3, 220, 620], [32.78, 32.98, 620, 220], [T.contactStatusScroll[0], T.contactStatusScroll[1], 220, 900]]),
    cursor: taps("C", [[T.contactFocus, within("#name", 0.4, 0.5)]]),
    clicks: ats("C", CLICKS.C),
    ...keysOf("C"),
    rand: [{ at: at("C", T.contactSubmit - 0.03), values: burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 }) }],
    events: [{ at: at("C", T.contactSubmit) + 0.2, run: async (ctx) => ctx.mark("sent", await ctx.js(() => ({ sent: document.querySelector(".form-cat").classList.contains("is-sent"), particles: document.querySelectorAll(".fx-particle").length, status: document.getElementById("form-status").textContent }))) }],
    anchors: { cat: { sel: ".form-cat" }, form: { sel: ".form-card" }, status: { sel: "#form-status" } },
    async verify(ctx, meta) {
      const v = await ctx.js(() => { const f = document.getElementById("contact-form"); return { name: f.elements.name.value, email: f.elements.email.value, pet: f.elements["pet-type"].value, inquiry: f.elements["inquiry-type"].value, message: f.elements.message.value }; });
      if (v.name !== SAMPLE.name || v.email !== SAMPLE.email || v.pet !== SAMPLE.pet || v.inquiry !== SAMPLE.inquiry || v.message !== SAMPLE.message) throw new Error(`C (9:16): form values ${JSON.stringify(v)}`);
      if (!meta.marks.sent?.sent || meta.marks.sent.particles < 20 || !/^Opening your email app/.test(meta.marks.sent.status)) throw new Error(`C (9:16): ${JSON.stringify(meta.marks.sent)}`);
    },
  },

  /** The prefill: the site selects Grooming, writes the message and scrolls its form card into view. */
  C2: {
    path: "/contact.html",
    html: "?service=grooming&pet=Siamese",
    duration: dur("C2"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    anchors: { form: { sel: ".form-card" }, inquiry: { sel: "#inquiry-type" } },
    async verify(ctx, meta) {
      if (meta.smooth.length !== 1) throw new Error(`C2 (9:16): prefill scroll ${JSON.stringify(meta.smooth)}`);
    },
  },

  /** The footer on the phone: the bunny on the border, then down to the critter stage and a tap on the runner. */
  F: {
    path: "/index.html",
    duration: dur("F"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    async prepare(ctx) {
      await ctx.preroll(T.footerClock.inView);
      await ctx.scrollTo(2900);
      await ctx.preroll(T.footerClock.start - T.footerClock.inView);
    },
    scroll: plan("F", [[37.95, 38.85, 2900, 3289]]),
    cursor: [
      { at: at("F", T.runnerTap - 0.12), to: within(".stage-runner", 0.5, 0.55), follow: true },
      { at: at("F", T.runnerTap + 0.08), to: "hold" },
    ],
    clicks: [at("F", CLICKS.F[0])],
    rand: [{ at: at("F", T.runnerTap - 0.02), values: burstValues(5, { life: 0.2, reach: [0.7, 0.95] }) }],
    events: [{ at: at("F", CLICKS.F[0]) + 0.05, run: async (ctx) => ctx.mark("boop", await ctx.js(() => ({ hearts: document.querySelectorAll(".fx-particle").length, booped: document.querySelector(".stage-runner").classList.contains("is-booped") }))) }],
    anchors: { stage: { sel: ".footer-stage" }, runner: { sel: ".stage-runner" }, bunny: { sel: ".footer-bunny" }, footer: { sel: "footer.site-footer" } },
    async verify(ctx, meta) {
      if (!meta.marks.boop?.booped || meta.marks.boop.hearts !== 5) throw new Error(`F (9:16): runner tap ${JSON.stringify(meta.marks.boop)}`);
    },
  },

  /** The end card on the phone: the hero scrolled to the mascot (its intro plays), the drawn lockup above; confetti at 43.00. */
  E: {
    path: "/index.html",
    duration: dur("E"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    css: `
      .site-header, .skip-link, .to-top { display: none !important; }
      .hero-cta .btn, .hero-stat, .hero-float--right { visibility: hidden !important; }
      /* on the phone the cat and bunny panels sit where the drawn lockup goes: hidden on this end card only */
      .hero-panel--cat, .hero-panel--bunny { visibility: hidden !important; }
    `,
    async prepare(ctx) {
      await ctx.scrollTo(540);
      // the scroll would speed the marquee up (main.js §10): let it settle (220 ms) before the shot opens
      await ctx.preroll(0.3);
    },
    rand: [{ at: at("E", T.endConfetti) - 0.02, values: [...burstValues(8, { life: 0.2 }), ...burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 })] }],
    events: [
      {
        at: at("E", T.endConfetti),
        run: (ctx) =>
          ctx.js(() => {
            const m = document.querySelector(".hero-mascot");
            m.click();
            const r = m.getBoundingClientRect();
            window.PetMotion.confetti(r.left + r.width / 2, r.top + r.height * 0.3);
          }),
      },
    ],
    anchors: heroAnchors,
  },
};
