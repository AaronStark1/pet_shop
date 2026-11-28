/**
 * THE edit decision list for the 45-second Pet Pals reel ("from hello to forever home"). One source
 * of truth, imported by the shot lists (shots.mjs, shots-vertical.mjs), the compositor (reel.html)
 * and the score (lib/score.js): every beat, segment, cut, click, keystroke, caption and sound cue
 * lives here, in reel seconds. A plain ES module with no imports, so Node and the page load the
 * same file.
 *
 * The grid is 120 BPM: a bar is 2.0 s, a beat 0.5 s, downbeats on even seconds. Transitions are
 * started so their rush hits the beat (brief §6):
 *   760 ms paw wipe / paw parade   rush at 52 % of the run   → start = beat − 0.40 s
 *   900 ms bubble / fishbowl iris  rush at 58.3 % (cover())  → start = beat − 0.52 s
 *   heart-and-paw deal             full cover 0.57 s in      → start = beat − 0.57 s
 * A click's press lands on its beat (that is when it sounds) and the release, when the site acts,
 * follows PRESS_S later. Segment `from` values are multiples of 1/90 s, so every reel subframe lands
 * exactly on a captured subframe in both cuts (16:9 films 180 subframes/s, 9:16 films 90).
 */

export const DURATION = 45.0;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const FPS = { "16x9": 60, "9x16": 30 };
export const SUB_FPS = { "16x9": 180, "9x16": 90 };

/** A press goes down PRESS_S before it comes up; the site acts on the release (click). */
export const PRESS_S = 0.06;
const r6 = (x) => Math.round(x * 1e6) / 1e6;
/** A click whose press lands on `beat`: the release (what CLICKS hold) is PRESS_S later. */
const onBeat = (beat) => r6(beat + PRESS_S);
/** Quantised to the 9:16 subframe grid (1/90 s), which the 16:9 grid (1/180 s) contains. */
export const q90 = (x) => Math.round(x * 90) / 90;

// the site's own transition maths (index.css §0 @keyframes vt-paw; motion.js; cover() for irises)
export const D_PAW = 0.76;
export const PAW_RUSH = 0.52;
export const D_IRIS = 0.9;
export const IRIS_RUSH = 0.583;
export const DEAL_LEAD = 0.57;
export const pawStart = (beat) => r6(beat - PAW_RUSH * D_PAW); // beat − 0.395
export const irisStart = (beat) => r6(beat - IRIS_RUSH * D_IRIS); // beat − 0.525

// ------------------------------------------------------------------------------- picture events
/** Where things happen, in reel seconds. Press times are on the musical grid; CLICKS hold releases. */
export const T = {
  // TITLE (drawn)
  titleCard: [0.0, 0.9], // the cream card slides in from the right
  titlePaw: 0.35, // the paw-print window opens on the Golden Retriever photo
  titleToes: [0.47, 0.53, 0.59, 0.65], // each toe pops (one pad pop each)
  titleWords: [0.15, 0.22], // PET, PALS mask-rise
  titleRule: 0.55, // the blue rule wipes in, then BEST FRIENDS FOR EVERY FAMILY
  titlePeek: [0.75, 1.1], // the pup peeks over the card; it blinks (and boops) at 1.10
  titleBlink: 1.1,

  // H — the home hero (first visit: the intro plays from the shot's first frame)
  heroCursorIn: [4.3, 4.85], // enters bottom-right, comes to rest beside the mascot
  /** The mascot, pressed on the 8th-note grid: four hops with 8 hearts/paws each, then the easter egg.
   *  The brief's 5.50 → 6.40 spacing (0.9 s) equals a burst's minimum 900 ms life, so the 2nd burst
   *  would end on the very subframe of the 5th click and motion.js's 40-particle budget would make
   *  the confetti 16 or 22 pieces by a race; one beat later (6.50) the 2nd burst has gone and all 22 fly. */
  mascotPresses: [5.0, 5.5, 5.75, 6.0, 6.5],
  heroScroll: [7.4, 7.9], // a little scroll: the marquee speeds up, then settles 220 ms after it stops
  heroScrollPx: 230,
  heroCursorOut: [8.1, 8.9],

  // P — the pets catalog
  cats: 10.0,
  siameseHeart: 12.5,
  favourites: 13.5,
  all: 15.0,
  searchFocus: 15.5,
  search: 16.0, // "breed", one keystroke per 16th note (0.125 s): the live search reads names and descriptions, and no
  //                rabbit's copy says "bunny" (it matches no card); "breed" finds exactly three of the four rabbits
  query: "breed",
  zzzSelect: 17.1,
  zzz: 17.2,
  reset: 17.75,
  keyEvery: 0.125,

  // SAT — one continuous shot: Services, then the header's About and Testimonials links. Each link runs the site's
  // own cross-document paw view transition (index.css §0, 760 ms, rush at 52 %); the capture holds virtual time from
  // the release until the next page is ready, so the transition starts on the release subframe and rushes on the beat.
  aboutNav: pawStart(22.0), // release; the press is PRESS_S earlier
  testimonialsNav: pawStart(26.0),
  aboutPeek: 24.0, // the bunny peeks up from the Ethical Breeding tile
  starsLit: 26.95,

  // C — contact: the cat watches the pointer, a click into Full Name (the cat looks, blinks), Enter on the empty form
  // (every required field shakes), the sample note typed in, Enter again (envelope, confetti, the hand-off status).
  // Both submits are Enter in a text field (the form's implicit submission, handled by the same submit listener as
  // the button): the button sits below the fold whenever the cat and its envelope are in view in this layout.
  contactCursorIn: [29.95, 30.7],
  contactFocus: 31.0,
  contactSubmitEmpty: 31.5,
  contactTyping: 31.62,
  contactSubmit: 33.0,
  contactStatusScroll: [33.55, 34.05], // the status line sits ~980 px below the cat: the page eases down to it

  // C2 — contact prefill (?service=grooming&pet=Siamese): the form card scrolls into view by itself
  prefillScroll: 0.25, // shot seconds after load (main.js §6 setTimeout 250)

  // F — the footer critter stage. Its virtual clock (seconds after the home page loaded): the footer comes into
  // view at 2.4 s (its loops start: runner 17 s, ball 520 ms alternate, zzz 2.6 s, fish 5.2 s), the bunny's first
  // hop fires at 2.5 s (main.js §9), and the shot opens at 4.36 s, so a hop landing (every 460 ms) falls on 38.00.
  footerClock: { inView: 2.4, bunny: 2.5, start: 4.36 },
  footerScroll: [37.6, 38.5],
  bunnyAt: 38.0, // the footer bunny is mid-border on this downbeat
  runnerTap: 39.0,
  toTop: 40.2, // the back-to-top ball launches; the page smooth-scrolls up under the T9 wipe

  // E — the end card on the real home hero
  endLockup: 41.3,
  endKicker: 42.2,
  endUrl: 42.7,
  endConfetti: 43.0,
  finalHit: 44.0,
};

/** Every press, as releases (the press went down PRESS_S before), per segment. */
export const CLICKS = {
  H: T.mascotPresses.map(onBeat),
  P: [T.cats, T.siameseHeart, T.favourites, T.all, T.searchFocus, T.reset].map(onBeat),
  SAT: [T.aboutNav, T.testimonialsNav],
  C: [T.contactFocus].map(onBeat),
  F: [T.runnerTap, T.toTop].map(onBeat),
};
/** Presses that are never released inside the footage. */
export const HOLDS = {};
export const DRAGS = {};

/** The contact form's sample note (brief §4.4): typed into the DOM, never sent anywhere. */
export const SAMPLE = { name: "Ava Paw", email: "ava@example.com", pet: "Siamese", inquiry: "adoption", message: "Hello! I am interested in adopting…" };

/** Builds a keystroke schedule: [text, every] types one character per `every` seconds, [key] presses a key; gap after each. */
function strokes(start, steps) {
  const out = [];
  let t = start;
  for (const s of steps) {
    if (s.text !== undefined) {
      [...s.text].forEach((ch, k) => out.push({ at: r6(t + k * s.every), text: ch }));
      t = r6(t + s.text.length * s.every + (s.gap ?? 0.02));
    } else {
      out.push({ at: r6(s.at ?? t), key: s.key });
      t = r6((s.at ?? t) + (s.gap ?? 0.02));
    }
  }
  return out;
}
/** Every keystroke in the reel, per segment (the score ticks each one; Enter submits sound a little firmer). */
export const KEYS = {
  P: [
    ...strokes(T.search, [{ text: T.query, every: T.keyEvery }]),
    { at: T.zzzSelect, key: "ControlOrMeta+a" },
    ...strokes(T.zzz, [{ text: "zzz", every: T.keyEvery }]),
  ],
  C: [
    { at: T.contactSubmitEmpty, key: "Enter", submit: true },
    // Full Name → Email → (Tab past Phone, Pet Type, Inquiry) Message → back to Inquiry ("p": Pet Shopping / Adoption) → Pet Type → Enter
    ...strokes(T.contactTyping, [
      { text: SAMPLE.name, every: 0.022 },
      { key: "Tab" },
      { text: SAMPLE.email, every: 0.02 },
      { key: "Tab" }, { key: "Tab" }, { key: "Tab" }, { key: "Tab" },
      { text: SAMPLE.message, every: 0.016 },
      { key: "Shift+Tab" },
      { key: "p" },
      { key: "Shift+Tab" },
      { text: SAMPLE.pet, every: 0.016 },
    ]),
    { at: T.contactSubmit, key: "Enter", submit: true },
  ],
};

// --------------------------------------------------------------------------------------- the edit
/** Reel time → shot time (shot t = reel t − from). `to` is the last reel second the segment is used. */
export const SEGMENTS = {
  title: { from: 0, to: 2.4 },
  // the hero's footage starts 0.77 s before the T1 paw opens, so the paw reveals the hero mid-intro (words popping, cards sliding in)
  H: { shot: "H", from: q90(0.83), to: 9.9 },
  P: { shot: "P", from: q90(8.9), to: 18.05 },
  SAT: { shot: "SAT", from: q90(17.9), to: 30.4 },
  C: { shot: "C", from: q90(29.4), to: 35.4 },
  C2: { shot: "C2", from: q90(34.6), to: 37.9 },
  F: { shot: "F", from: q90(37.1), to: 41.4 },
  E: { shot: "E", from: q90(40.6), to: 44.9 },
  gold: { from: 44.1, to: DURATION },
};

/**
 * Transitions, all from the site's own motion language (brief §7):
 *   paw     §7.1 the paw-print mask of @keyframes vt-paw (dir +1 forward, −1 back)
 *   bubbles §7.2 the bubble iris, opening over an anchor in A
 *   deal    §7.3 the heart-and-paw deal, full cover at `cover`
 *   bowl    §7.4 the footer fishbowl iris
 *   parade  §7.5 the paw parade (.paw-walk's 420 ms step)
 */
export const CUTS = [
  { id: "T1", kind: "paw", at: pawStart(2.0), dur: D_PAW, a: "title", b: "H", dir: 1, beat: 2.0 },
  { id: "T2", kind: "bubbles", at: irisStart(9.5), dur: D_IRIS, a: "H", b: "P", origin: ["H", "dish"], beat: 9.5 },
  { id: "T3", kind: "deal", at: r6(18.0 - DEAL_LEAD), dur: 1.2, a: "P", b: "SAT", cover: 18.0, beat: 18.0 },
  { id: "T6", kind: "bowl", at: irisStart(30.0), dur: D_IRIS, a: "SAT", b: "C", beat: 30.0 },
  { id: "T7", kind: "paw", at: pawStart(35.0), dur: D_PAW, a: "C", b: "C2", dir: 1, beat: 35.0, small: true },
  { id: "T8", kind: "parade", at: pawStart(37.5), dur: D_PAW, a: "C2", b: "F", beat: 37.5 },
  { id: "T9", kind: "paw", at: pawStart(41.0), dur: D_PAW, a: "F", b: "E", dir: 1, beat: 41.0 },
  { id: "T10", kind: "paw", at: pawStart(44.5), dur: D_PAW, a: "E", b: "gold", dir: 1, beat: 44.5, small: true },
];
/**
 * The 9:16 edit. On the phone the header's links live in a drawer whose toggle sits in the platform's top bar
 * (outside the safe zone), so Services, About and Testimonials are filmed as three shots and joined by the
 * compositor's paw wipe at exactly the times the 16:9 cut's real view transitions rush (same beats, same WAV).
 * The bubble iris opens from the mascot: on the phone the featured card has scrolled away by then.
 */
const SEGMENTS_V = (() => {
  const { SAT, ...rest } = SEGMENTS;
  return { ...rest, S: { shot: "S", from: SAT.from, to: 22.4 }, AB: { shot: "AB", from: q90(21.6), to: 26.4 }, T: { shot: "T", from: q90(25.6), to: SAT.to } };
})();
const CUTS_V = [
  ...CUTS.map((c) => (c.id === "T2" ? { ...c, origin: ["H", "mascot"] } : c.id === "T3" ? { ...c, b: "S" } : c.id === "T6" ? { ...c, a: "T" } : c)),
  { id: "T4", kind: "paw", at: pawStart(22.0), dur: D_PAW, a: "S", b: "AB", dir: 1, beat: 22.0 },
  { id: "T5", kind: "paw", at: pawStart(26.0), dur: D_PAW, a: "AB", b: "T", dir: 1, beat: 26.0 },
].sort((a, b) => a.at - b.at);
/** The edit for an aspect: { SEGMENTS, CUTS, APP_PAWS }. */
export const edit = (aspect) => (aspect === "9x16" ? { SEGMENTS: SEGMENTS_V, CUTS: CUTS_V, APP_PAWS: [] } : { SEGMENTS, CUTS, APP_PAWS });

/** The site's own paw view transitions, filmed in the SAT shot (not drawn): the score answers them like a paw wipe. */
export const APP_PAWS = [
  { id: "T4", at: T.aboutNav, dur: D_PAW, beat: 22.0, from: "services.html", to: "about.html" },
  { id: "T5", at: T.testimonialsNav, dur: D_PAW, beat: 26.0, from: "about.html", to: "testimonials.html" },
];
/** Flat fields the compositor draws (no footage): the signature gold. */
export const FIELDS = { title: "#FBCB5B", gold: "#FBCB5B" };

/** Captions: on in 9:16 (social plays muted), off in 16:9. ≤ 4 words, all true. */
export const CAPTIONS = [
  { text: "MEET THE CREW", from: 4.5, to: 7.4 },
  { text: "FILTER · SEARCH · FIND", from: 10.6, to: 17.0 },
  { text: "FOUR KINDS OF CARE", from: 18.6, to: 21.4 },
  { text: "SINCE 2010", from: 22.6, to: 25.9 },
  { text: "GOOD WORDS, REAL LOVE", from: 26.6, to: 29.4 },
  { text: "SEND A NOTE", from: 31.0, to: 34.4 },
  { text: "FOREVER STARTS HERE", from: 37.5, to: 40.4 },
];

export const TITLE = { words: ["PET", "PALS"], kicker: "BEST FRIENDS FOR EVERY FAMILY" };
export const END_CARD = { lockup: ["PET", "PALS"], kicker: "DISCOVER · ADOPT · LOVE", url: "github.com/AaronStark1/pet_shop" };

/** Shot time for a reel time in a segment. */
export const shotTime = (segment, reel) => r6(reel - SEGMENTS[segment].from);
/** Reel time for a shot time. */
export const reelTime = (segment, shot) => r6(shot + SEGMENTS[segment].from);
/** The rush (the beat a transition is aimed at) of a cut. */
export const rushOf = (c) => (c.kind === "deal" ? c.cover : c.kind === "paw" || c.kind === "parade" ? r6(c.at + PAW_RUSH * c.dur) : r6(c.at + IRIS_RUSH * c.dur));

/** Checks the edit's own rules (run by render.mjs before anything is drawn). */
export function validateTimeline(aspect = "16x9") {
  const problems = [];
  const { SEGMENTS, CUTS } = edit(aspect);
  for (const [id, s] of Object.entries(SEGMENTS)) {
    if (s.shot && Math.abs(s.from * 90 - Math.round(s.from * 90)) > 1e-6) problems.push(`segment ${id} starts at ${s.from}, not a multiple of 1/90 s`);
  }
  for (const c of CUTS) {
    const a = SEGMENTS[c.a], b = SEGMENTS[c.b];
    if (!a || !b) problems.push(`cut ${c.id} names a missing segment`);
    else {
      const aNeeds = c.kind === "deal" ? c.cover : c.at + c.dur;
      if (a.to < aNeeds - 1e-6) problems.push(`cut ${c.id}: ${c.a} ends at ${a.to}, before the cut needs it (${aNeeds})`);
      const bNeeds = c.kind === "deal" ? c.cover : c.at;
      if (b.from > bNeeds + 1e-6) problems.push(`cut ${c.id}: ${c.b} starts at ${b.from}, after the cut needs it (${bNeeds})`);
    }
    if (Math.abs(rushOf(c) - c.beat) > 0.006) problems.push(`cut ${c.id}: rush at ${rushOf(c)}, not on its beat ${c.beat}`);
  }
  for (const [seg, list] of Object.entries(KEYS)) {
    for (let i = 1; i < list.length; i++) if (list[i].at < list[i - 1].at - 1e-9) problems.push(`keystrokes in ${seg} out of order at ${list[i].at}`);
  }
  const lastTyped = KEYS.C.filter((k) => !k.submit).at(-1).at;
  if (lastTyped >= T.contactSubmit - 0.01) problems.push(`the sample note is still being typed at ${lastTyped}, after the submit`);
  for (const w of APP_PAWS) if (Math.abs(w.at + PAW_RUSH * w.dur - w.beat) > 0.006) problems.push(`in-app ${w.id}: rush off its beat`);
  return problems;
}
