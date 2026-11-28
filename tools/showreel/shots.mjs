/**
 * The 16:9 reel's shots: what capture.mjs films on the running site at 1600×900 (DSF 1.5), 180
 * subframes a second. Every time here comes from timeline.mjs (reel seconds) and is converted to
 * shot time with `at(segment, reel)`: nothing is typed twice. `cursor` keys glide between targets
 * (a target resolves when its glide starts; "hold" stays put; `follow` re-resolves every subframe),
 * `clicks` are releases (the button went down PRESS_S before; `nav` follows a link and holds the
 * clock until the next page is ready), `type`/`keys` are keystrokes, `rand` pushes scripted
 * Math.random values just before a burst, `events` run hooks that wait in real time but never move
 * virtual time, and `anchors` are element rects recorded every third subframe for the compositor.
 *
 * Positions are the site's own layout at 1600×900 (measured, then read live from the page).
 */
import { SEGMENTS, T, CLICKS, KEYS, SAMPLE } from "./timeline.mjs";
import { centre, within, atScroll, glide, burstValues } from "./lib/shot-helpers.mjs";

/** Shot time of a reel time in segment `id`. */
export const at = (id, reel) => Math.round((reel - SEGMENTS[id].from) * 1e6) / 1e6;
/** A segment's footage length: its reel span plus a few subframes of slack (a multiple of 1/90 s). */
export const dur = (id) => Math.round((SEGMENTS[id].to - SEGMENTS[id].from + 0.06) * 90) / 90;
const ats = (id, list) => (list ?? []).map((t) => (typeof t === "number" ? at(id, t) : { ...t, at: at(id, t.at) }));
/** Keystrokes of a segment, in shot time. */
const keysOf = (id) => {
  const k = KEYS[id] ?? [];
  return {
    type: k.filter((s) => s.text !== undefined).map((s) => ({ at: at(id, s.at), text: s.text, every: 0 })),
    keys: k.filter((s) => s.key).map((s) => ({ at: at(id, s.at), key: s.key })),
  };
};
/** Piecewise scroll: [[reel t0, reel t1, from, to], ...] → y(t) in shot time (ease in-out), holding between spans;
 *  a [reel t0, null] span leaves the page alone from t0 (a page that has just loaded keeps its own position). */
const scrollPlan = (id, spans, { hz = 0 } = {}) => {
  const parts = spans.map(([t0, t1, a, b]) => (t1 === null ? { t0: at(id, t0), f: () => null } : { t0: at(id, t0), t1: at(id, t1), f: glide(at(id, t0), at(id, t1), a, b, { hz }) }));
  return (t) => {
    let y = null;
    for (const p of parts) if (t >= p.t0 - 1e-9) y = p.f(t);
    return y;
  };
};

const heroAnchors = {
  wordmark: { sel: ".hero-title" },
  mascot: { sel: ".hero-mascot" },
  dish: { sel: ".hero-float--left .hero-card" },
  spa: { sel: ".hero-float--right .hero-card" },
  tagline: { sel: ".hero-tagline" },
  marquee: { sel: ".marquee" },
  arch: { sel: ".hero-arch" },
};

export const SHOTS = {
  /** Reel 1.43–9.90: the home hero on a first visit — the intro plays from the first frame (word-pop, cards
   *  slide in, panels rise, the mascot hops in). The cursor enters at 4.30 leaving paw prints, the mascot tilts
   *  toward it; four presses hop it with hearts and paws, the fifth throws the paw confetti; a little scroll
   *  speeds the marquee up and it settles. */
  H: {
    path: "/index.html",
    duration: dur("H"),
    cursor: [
      { at: at("H", T.heroCursorIn[0]), to: [1650, 930] },
      { at: at("H", T.heroCursorIn[1]), to: within(".hero-mascot", 0.62, 0.36) },
      { at: at("H", T.mascotPresses[0] - 0.12), to: within(".hero-mascot", 0.5, 0.32) },
      { at: at("H", T.mascotPresses[4] + 0.3), to: "hold" },
      { at: at("H", T.mascotPresses[4] + 0.75), to: within(".hero-mascot", 0.78, 0.2) },
      { at: at("H", T.heroCursorOut[0]), to: "hold" },
      { at: at("H", T.heroCursorOut[1]), to: [1700, 380] },
    ],
    clicks: ats("H", CLICKS.H),
    // motion.js draws angle jitter, reach, spin, size, then a duration per particle. Hop bursts 1, 3 and 4 live
    // 960–990 ms; burst 2 lives exactly 900 ms, so it has gone (and refunded its 8 of the 40-particle budget)
    // before the fifth press, and the confetti throws all 22 pieces.
    rand: [
      { at: at("H", T.mascotPresses[0] - 0.02), values: burstValues(8, { life: 0.2 }) },
      { at: at("H", T.mascotPresses[1] - 0.02), values: burstValues(8, { life: 0, jitter: 0.62 }) },
      { at: at("H", T.mascotPresses[2] - 0.02), values: burstValues(8, { life: 0.3, jitter: 0.38 }) },
      { at: at("H", T.mascotPresses[3] - 0.02), values: burstValues(8, { life: 0.3, jitter: 0.56 }) },
      { at: at("H", T.mascotPresses[4] - 0.02), values: burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 }) },
    ],
    // a real 60 Hz scroll: one position per display frame, as a trackpad delivers it (the marquee's velocity maths is per frame)
    scroll: scrollPlan("H", [[T.heroScroll[0], T.heroScroll[1], 0, T.heroScrollPx]], { hz: 60 }),
    events: [
      { at: at("H", T.mascotPresses[4]) + 0.08, run: async (ctx) => ctx.mark("confetti", await ctx.js(() => document.querySelectorAll(".fx-particle").length)) },
      { at: at("H", (T.heroScroll[0] + T.heroScroll[1]) / 2), run: async (ctx) => ctx.mark("marqueeRate", await ctx.js(() => document.querySelector(".marquee-track").getAnimations()[0]?.playbackRate)) },
    ],
    anchors: heroAnchors,
    async verify(ctx, meta) {
      const s = await ctx.js(() => ({ rate: document.querySelector(".marquee-track").getAnimations()[0]?.playbackRate, left: document.querySelectorAll(".fx-particle").length }));
      if (meta.marks.confetti < 38) throw new Error(`H: ${meta.marks.confetti} particles after the 5th press (16 + the full 22 expected)`);
      if (!(meta.marks.marqueeRate > 1.4) || s.rate !== 1) throw new Error(`H: marquee rate ${meta.marks.marqueeRate} mid-scroll, ${s.rate} at the end`);
      if (meta.rand.filter((r) => r.scripted).length !== 4 * 40 + 110) throw new Error(`H: scripted randomness not consumed as planned`);
    },
  },

  /** Reel 8.90–18.05: the pets catalog. CATS (10.00) glides four cats in; the heart on Siamese (12.50) pops
   *  and bumps the badge; FAVOURITES (13.50) leaves Siamese; ALL (15.00); the search finds three rabbits
   *  ("breed", 16.00); "zzz" (17.20) wakes the sleeping-critter empty state; Reset All Filters (17.80). */
  P: {
    path: "/pets.html",
    duration: dur("P"),
    scroll: scrollPlan("P", [[9.55, 9.95, 0, 560]]),
    cursor: [
      { at: at("P", 9.3), to: [1640, 980] },
      { at: at("P", T.cats - 0.14), to: atScroll('.filter-pill[data-filter="cats"]', 560, 0.46, 0.5) },
      { at: at("P", T.cats + 0.35), to: "hold" },
      { at: at("P", 11.2), to: [1040, 560] },
      { at: at("P", 11.7), to: "hold" },
      { at: at("P", T.siameseHeart - 0.12), to: within('.fav-btn[data-fav="Siamese"]', 0.5, 0.5) },
      { at: at("P", T.siameseHeart + 0.3), to: "hold" },
      { at: at("P", T.favourites - 0.14), to: within('.filter-pill[data-filter="favourites"]', 0.42, 0.5) },
      { at: at("P", T.favourites + 0.4), to: "hold" },
      { at: at("P", T.all - 0.16), to: within('.filter-pill[data-filter="all"]', 0.5, 0.5) },
      { at: at("P", T.all + 0.12), to: "hold" },
      { at: at("P", T.searchFocus - 0.12), to: within("#pet-search", 0.3, 0.5) },
      { at: at("P", T.searchFocus + 0.2), to: "hold" },
      { at: at("P", T.search + 0.1), to: within("#pet-search", 0.62, 1.6) },
      { at: at("P", 17.25), to: "hold" },
      { at: at("P", T.reset - 0.14), to: within("#reset-filters-btn", 0.5, 0.5) },
      { at: at("P", SEGMENTS.P.to), to: "hold" },
    ],
    clicks: ats("P", CLICKS.P),
    rand: [{ at: at("P", T.siameseHeart - 0.02), values: burstValues(7, { life: 0.25, reach: [0.6, 0.9] }) }],
    ...keysOf("P"),
    events: [
      { at: at("P", T.cats + 0.6), run: async (ctx) => ctx.mark("cats", await ctx.js(() => [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).map((c) => c.dataset.name))) },
      { at: at("P", T.favourites + 0.6), run: async (ctx) => ctx.mark("favourites", await ctx.js(() => [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).map((c) => c.dataset.name))) },
      { at: at("P", T.search + 0.95), run: async (ctx) => ctx.mark("search", await ctx.js(() => ({ q: document.getElementById("pet-search").value, shown: [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).map((c) => c.dataset.name) }))) },
      { at: at("P", T.zzz + 0.1), run: async (ctx) => ctx.mark("empty", await ctx.js(() => ({ q: document.getElementById("pet-search").value, hidden: document.getElementById("no-pets-found").hidden, title: document.getElementById("no-pets-title").textContent }))) },
    ],
    anchors: {
      pills: { sel: ".filter-bar" }, // the brief's "filter" anchor (renamed: reel.html must not contain that word)
      cats: { sel: '.filter-pill[data-filter="cats"]' },
      favourites: { sel: '.filter-pill[data-filter="favourites"]' },
      search: { sel: "#pet-search" },
      heart: { sel: '.fav-btn[data-fav="Siamese"]' },
      siamese: { sel: '.pet-card[data-name="Siamese"]' },
      grid: { sel: ".pets-section .container" },
      empty: { sel: "#no-pets-found" },
      badge: { sel: ".fav-link" },
    },
    async verify(ctx, meta) {
      const m = meta.marks;
      if (m.cats?.join() !== "Persian,Siamese,British Shorthair,Bengal") throw new Error(`P: CATS showed ${m.cats}`);
      if (m.favourites?.join() !== "Siamese") throw new Error(`P: FAVOURITES showed ${m.favourites}`);
      if (m.search?.q !== T.query || m.search?.shown.join() !== "Creme d'Argent,Blanc de Hotot,Alaskan") throw new Error(`P: search ${JSON.stringify(m.search)}`);
      if (m.empty?.hidden !== false || !/No companions found/.test(m.empty?.title ?? "")) throw new Error(`P: empty state ${JSON.stringify(m.empty)}`);
      const s = await ctx.js(() => ({ shown: [...document.querySelectorAll(".pet-card")].filter((c) => !c.hidden && !c.closest(".pets-category").hidden).length, q: document.getElementById("pet-search").value, fav: localStorage.getItem("petpals:favourites") }));
      if (s.shown !== 16 || s.q !== "") throw new Error(`P: after Reset ${s.shown} cards, query "${s.q}"`);
      if (s.fav !== '["Siamese"]') throw new Error(`P: favourites storage ${s.fav}`);
    },
  },

  /** Reel 17.90–30.40, one continuous shot: Services (the four services, each vignette playing under the
   *  cursor), the header's About link (the site's paw view transition rushes on 22.00), About (Our Story and
   *  its 2010 badge, the bunny peeking from a tile, the team, the four commitments), the Testimonials link
   *  (rush 26.00), Testimonials (the stars fill, avatars bounce, the buddy sends hearts up). */
  SAT: {
    path: "/services.html",
    duration: dur("SAT"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    scroll: scrollPlan("SAT", [
      [18.7, 19.2, 0, 560],
      [19.75, 20.2, 560, 1080],
      [20.9, 21.3, 1080, 1820],
      // about.html: a new document starts at the top, and is left alone until it scrolls
      [T.aboutNav, null],
      [22.9, 23.35, 0, 530],
      [24.2, 24.55, 530, 1880],
      [24.85, 25.15, 1880, 2760],
      // testimonials.html
      [T.testimonialsNav, null],
      [26.4, 26.95, 0, 540],
    ]),
    cursor: [
      { at: at("SAT", 18.9), to: [1660, 760] },
      { at: at("SAT", 19.3), to: atScroll(".service-row--01 .service-desc-block", 560, 0.4, 0.45) },
      { at: at("SAT", 19.75), to: "hold" },
      { at: at("SAT", 20.25), to: atScroll(".service-row--02", 1080, 0.55, 0.42) },
      { at: at("SAT", 20.5), to: "hold" },
      { at: at("SAT", 20.75), to: atScroll(".service-row--03", 1080, 0.45, 0.4) },
      { at: at("SAT", 20.95), to: "hold" },
      { at: at("SAT", 21.3), to: atScroll(".service-row--04", 1820, 0.42, 0.42) },
      { at: at("SAT", 21.36), to: "hold" },
      { at: at("SAT", T.aboutNav - 0.12), to: within('.site-header a.nav-link[href="./about.html"]', 0.45, 0.55) },
      { at: at("SAT", 22.5), to: "hold" },
      { at: at("SAT", 23.45), to: atScroll(".bento-story", 530, 0.62, 0.62) },
      { at: at("SAT", 24.15), to: "hold" },
      { at: at("SAT", 24.6), to: [1240, 600] },
      { at: at("SAT", 25.2), to: "hold" },
      { at: at("SAT", T.testimonialsNav - 0.12), to: within('.site-header a.nav-link[href="./testimonials.html"]', 0.45, 0.55) },
      { at: at("SAT", 26.6), to: "hold" },
      { at: at("SAT", 27.9), to: atScroll(".testimonial-card:nth-child(2)", 540, 0.7, 0.3) },
      { at: at("SAT", 28.6), to: "hold" },
      { at: at("SAT", 29.3), to: [1700, 820] },
    ],
    clicks: CLICKS.SAT.map((t) => ({ at: at("SAT", t), nav: true })),
    events: [
      { at: at("SAT", 24.05), run: async (ctx) => ctx.mark("peek", await ctx.js(() => { const p = document.querySelector(".tile-peek"); return p ? { inview: p.classList.contains("is-inview"), t: getComputedStyle(p.querySelector(".critter")).transform } : null; })) },
      { at: at("SAT", 27.2), run: async (ctx) => ctx.mark("stars", await ctx.js(() => [...document.querySelectorAll(".stars")].map((s) => s.classList.contains("is-lit")))) },
    ],
    anchors: {
      service1: { sel: ".service-row--01" },
      service2: { sel: ".service-row--02" },
      service3: { sel: ".service-row--03" },
      service4: { sel: ".service-row--04" },
      story: { sel: ".bento-story" },
      year: { sel: ".bento-year" },
      peek: { sel: ".tile-peek" },
      team: { sel: ".team-grid" },
      commit: { sel: ".about-certifications" },
      feature: { sel: ".testimonial-card--feature" },
      quote: { sel: ".testimonial-card--feature blockquote" },
      stars: { sel: ".testimonial-card--feature .stars" },
      buddy: { sel: ".t-buddy" },
      title: { sel: ".page-title" },
    },
    async verify(ctx, meta) {
      const urls = meta.docs.map((d) => d.url);
      if (urls.join() !== "/services.html,/about.html,/testimonials.html" || !meta.docs.slice(1).every((d) => d.viewTransition)) throw new Error(`SAT: documents ${JSON.stringify(meta.docs)}`);
      if (!meta.marks.peek?.inview) throw new Error(`SAT: the tile bunny was not peeking at 24.05: ${JSON.stringify(meta.marks.peek)}`);
      if (!meta.marks.stars?.[0]) throw new Error(`SAT: the featured stars were not lit at 27.2`);
    },
  },

  /** Reel 29.40–35.40: the contact form. The cat's eyes follow the pointer, then the field it clicks; Enter on
   *  the empty form shakes every required field; the sample note goes in; Enter again: the cat holds up the
   *  envelope, paw confetti, and the site's own "Opening your email app…" line (the hand-off is neutralised). */
  C: {
    path: "/contact.html",
    duration: dur("C"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    async prepare(ctx) {
      await ctx.scrollTo(470);
      await ctx.preroll(1.6); // the side cards' reveals settle; the map tile has loaded
    },
    scroll: scrollPlan("C", [[T.contactStatusScroll[0], T.contactStatusScroll[1], 470, 660]]),
    cursor: [
      { at: at("C", T.contactCursorIn[0]), to: [1660, 640] },
      { at: at("C", 30.45), to: [1190, 420] },
      { at: at("C", 30.7), to: [560, 300] },
      { at: at("C", T.contactFocus - 0.14), to: within("#name", 0.4, 0.5) },
      { at: at("C", T.contactFocus + 0.3), to: "hold" },
      { at: at("C", 31.9), to: [1000, 800] },
      { at: at("C", SEGMENTS.C.to), to: "hold" },
    ],
    clicks: ats("C", CLICKS.C),
    ...keysOf("C"),
    rand: [{ at: at("C", T.contactSubmit - 0.03), values: burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 }) }],
    events: [
      { at: at("C", T.contactSubmitEmpty) + 0.05, run: async (ctx) => ctx.mark("shaking", await ctx.js(() => [...document.querySelectorAll(".form-group.is-shaking")].length)) },
      { at: at("C", T.contactSubmit) + 0.2, run: async (ctx) => ctx.mark("sent", await ctx.js(() => ({ sent: document.querySelector(".form-cat").classList.contains("is-sent"), particles: document.querySelectorAll(".fx-particle").length, status: document.getElementById("form-status").textContent }))) },
    ],
    anchors: {
      cat: { sel: ".form-cat" },
      envelope: { sel: ".form-cat .held-in" },
      form: { sel: ".form-card" },
      status: { sel: "#form-status" },
      name: { sel: "#name" },
      submit: { sel: ".form-submit" },
    },
    async verify(ctx, meta) {
      if (meta.marks.shaking !== 4) throw new Error(`C: ${meta.marks.shaking} fields shaking after the empty submit (4 required)`);
      const v = await ctx.js(() => { const f = document.getElementById("contact-form"); return { name: f.elements.name.value, email: f.elements.email.value, pet: f.elements["pet-type"].value, inquiry: f.elements["inquiry-type"].value, message: f.elements.message.value }; });
      if (v.name !== SAMPLE.name || v.email !== SAMPLE.email || v.pet !== SAMPLE.pet || v.inquiry !== SAMPLE.inquiry || v.message !== SAMPLE.message) throw new Error(`C: form values ${JSON.stringify(v)}`);
      if (!meta.marks.sent?.sent || meta.marks.sent.particles < 20 || !/^Opening your email app with this message ready to send\./.test(meta.marks.sent.status)) throw new Error(`C: valid submit ${JSON.stringify(meta.marks.sent)}`);
      if (!meta.suppressed.some((s) => /mailto/.test(s.label))) throw new Error("C: the mailto hand-off was not neutralised");
    },
  },

  /** Reel 34.60–37.90: contact.html?service=grooming&pet=Siamese. Grooming is selected and the message
   *  written by the site; it scrolls the form card into view by itself (main.js §6, on virtual time); the
   *  page eases up so the cat watches the pointer. No submit. */
  C2: {
    path: "/contact.html",
    html: "?service=grooming&pet=Siamese",
    duration: dur("C2"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    events: [{ at: at("C2", 35.6) - 0.02, run: async (ctx) => { ctx.vars.y0 = await ctx.js(() => Math.round(scrollY)); ctx.mark("prefillScroll", ctx.vars.y0); } }],
    scroll: (t) => null,
    cursor: [
      { at: at("C2", 35.9), to: [1660, 700] },
      { at: at("C2", 36.5), to: [1060, 520] },
      { at: at("C2", 37.3), to: [620, 640] },
      { at: at("C2", SEGMENTS.C2.to), to: "hold" },
    ],
    anchors: { form: { sel: ".form-card" }, cat: { sel: ".form-cat" }, inquiry: { sel: "#inquiry-type" }, message: { sel: "#message" } },
    async verify(ctx, meta) {
      const v = await ctx.js(() => { const f = document.getElementById("contact-form"); return { inquiry: f.elements["inquiry-type"].value, pet: f.elements["pet-type"].value, message: f.elements.message.value }; });
      if (v.inquiry !== "grooming" || v.pet !== "Siamese" || !/^Hello! I am interested in adopting \/ inquiring about the Siamese\./.test(v.message)) throw new Error(`C2: prefill ${JSON.stringify(v)}`);
      if (meta.smooth.length !== 1 || meta.smooth[0].source !== "scrollIntoView") throw new Error(`C2: prefill scroll ${JSON.stringify(meta.smooth)}`);
    },
  },

  /** Reel 37.10–41.40: the footer critter stage (home page). The page eases to the bottom (the progress pup
   *  trots), the bunny hops along the border (its first hop, 2.5 s after load, is placed so a landing falls on
   *  38.00), the runner chases its ball, the cat watches, the sleeper snoozes, the fish jumps; a tap on the
   *  runner (39.00) throws five hearts/paws/sparkles; the back-to-top ball launches (40.20). */
  F: {
    path: "/index.html",
    duration: dur("F"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    async prepare(ctx) {
      // virtual 0 → 2.4 s at the top; then the footer comes into view (its loops start at 2.4 s), the bunny's
      // first hop fires at 2.5 s, and the shot opens at 4.36 s: the hop's sixth landing is on reel 38.00
      await ctx.preroll(T.footerClock.inView);
      await ctx.scrollTo(2150);
      await ctx.preroll(T.footerClock.start - T.footerClock.inView);
      ctx.mark("v0", await ctx.js(() => window.__vt.now));
    },
    // the page is left alone from the ball's launch: the site's own smooth scroll to the top takes over
    scroll: scrollPlan("F", [[T.footerScroll[0], T.footerScroll[1], 2150, 2344], [T.toTop, null]]),
    cursor: [
      { at: at("F", 38.15), to: [1660, 560] },
      { at: at("F", T.runnerTap - 0.3), to: within(".stage-runner", 0.5, 0.55), follow: true },
      { at: at("F", T.runnerTap + 0.08), to: "hold" },
      { at: at("F", 39.6), to: [1220, 640] },
      { at: at("F", T.toTop - 0.14), to: within(".to-top", 0.48, 0.5) },
      { at: at("F", SEGMENTS.F.to), to: "hold" },
    ],
    clicks: ats("F", CLICKS.F),
    rand: [{ at: at("F", T.runnerTap - 0.02), values: burstValues(5, { life: 0.2, reach: [0.7, 0.95] }) }],
    events: [{ at: at("F", CLICKS.F[0]) + 0.05, run: async (ctx) => ctx.mark("boop", await ctx.js(() => ({ hearts: document.querySelectorAll(".fx-particle").length, booped: document.querySelector(".stage-runner").classList.contains("is-booped") }))) }],
    anchors: {
      stage: { sel: ".footer-stage" },
      runner: { sel: ".stage-runner" },
      bunny: { sel: ".footer-bunny" },
      bowl: { sel: ".stage-bowl" },
      cat: { sel: ".stage-cat" },
      footer: { sel: "footer.site-footer" },
      totop: { sel: ".to-top" },
      brand: { sel: ".footer-brand" },
    },
    async verify(ctx, meta) {
      if (!meta.marks.boop?.booped || meta.marks.boop.hearts !== 5) throw new Error(`F: runner tap ${JSON.stringify(meta.marks.boop)}`);
      if (!meta.smooth.some((s) => s.source === "scrollTo" && s.to === 0)) throw new Error(`F: back-to-top did not scroll ${JSON.stringify(meta.smooth)}`);
      const lastY = meta.frames.filter((f) => f.y !== undefined).at(-1).y;
      if (lastY > 50) throw new Error(`F: the page ended at scrollY ${lastY}, not back at the top`);
    },
  },

  /** Reel 40.60–44.90: the end card on the real home hero, first visit (the intro plays: the real PET PALS
   *  wordmark pops in, the featured card slides in, the mascot hops in). The header, the CTA button, the
   *  stats and the spa card are hidden by injected CSS; the wordmark, tagline, mascot and featured card are
   *  the site's. At 43.00 the mascot is clicked from script and the site's own paw confetti flies from it. */
  E: {
    path: "/index.html",
    duration: dur("E"),
    init: { local: { "petpals:favourites": '["Siamese"]' } },
    css: `
      .site-header, .skip-link, .to-top { display: none !important; }
      .hero-cta .btn, .hero-stat, .hero-float--right { visibility: hidden !important; }
    `,
    rand: [{ at: at("E", T.endConfetti) - 0.02, values: [...burstValues(8, { life: 0.2 }), ...burstValues(22, { reach: [0.42, 0.98], size: [0.4, 0.8], life: (i) => (i % 5) / 4 })] }],
    events: [
      {
        at: at("E", T.endConfetti),
        run: (ctx) =>
          ctx.js(() => {
            const m = document.querySelector(".hero-mascot");
            m.click(); // the hop and its eight hearts/paws
            const r = m.getBoundingClientRect();
            window.PetMotion.confetti(r.left + r.width / 2, r.top + r.height * 0.3); // the egg's own shower, from the same point
          }),
      },
    ],
    anchors: heroAnchors,
  },
};
