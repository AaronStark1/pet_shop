/**
 * Virtual time for filming the real site frame by frame.
 *
 * Ported from cook-with-me/tools/showreel/lib/vclock.js (itself from the SpecShield showreel).
 * Injected with addInitScript before any page script, it replaces the page's clocks
 * (performance.now, Date, Event.timeStamp) and schedulers (timers, requestAnimationFrame, idle
 * callbacks) with ones that only move when the capture calls `__vt.step(ms)`. CSS animations, CSS
 * transitions, Web Animations and View Transition pseudo-elements are pinned to the same clock, so
 * every frame is a pure function of the scripted inputs and re-running a shot reproduces it.
 *
 * Kept from Cook With Me: animations the PAGE controls stay the page's (a page pause / currentTime
 * write / play is honoured); each driven animation keeps its own local time and advances by
 * dt × playbackRate; an animation that reaches its end is finish()ed, CSS transitions included;
 * Math.random is a seeded PRNG behind a scripted queue; an animation first seen starts at local 0.
 *
 * Added for this static site (brief §5.1):
 *  1. Pinned from the first frame the document renders: a real requestAnimationFrame loop keeps
 *     every animation at its virtual time while the capture waits in real time for fonts and
 *     photos, so the home intro (word-pop, floats, mascot hop-in) never runs ahead unseen.
 *  2. Element.prototype.animate is born at its virtual moment: a burst, a FLIP or the footer bunny
 *     started inside a timer, a rAF or an input handler is paused at local 0 *right then*, so the
 *     still taken after a click never catches a particle at a real-time-dependent position.
 *  3. Finish events land before the next input: after advancing, step() waits for one real
 *     rendering update (its rAF), which dispatches pending animation events (onfinish, animationend,
 *     transitionend). A burst's particles are removed, and motion.js's 40-particle budget refunded,
 *     on the step they end, never racing the click that follows.
 *  4. Smooth scrolls run on virtual time: window.scrollTo/scroll/scrollBy and
 *     Element.scrollIntoView with behavior "smooth" (the contact prefill, the back-to-top ball) are
 *     replayed by the clock with an ease-in-out whose length grows with the distance, instead of
 *     the compositor's real-time animation. The target comes from the browser itself (a native
 *     instant scroll, read back and undone in the same task, so it is never painted).
 *  5. document.hidden is false and visibilityState is "visible" for the whole shot.
 *  6. Guards: a timer whose callback source matches a guard is never scheduled, and is logged.
 *     The capture guards /location\.href\s*=/ (the contact form's mailto: hand-off, 900 ms after a
 *     valid submit): Location's href is an own, non-configurable property of each Location object,
 *     so it cannot be overridden from script, and a mailto: navigation must never reach the browser.
 */
export const VCLOCK_SCRIPT = String.raw`
(() => {
  if (window.__vt) return;
  const EPOCH = Date.UTC(2026, 10, 27, 18, 30, 0);
  const NativeDate = Date;
  const realSetTimeout = window.setTimeout.bind(window);
  const realRAF = window.requestAnimationFrame.bind(window);
  const toSource = Function.prototype.toString;
  let now = 0;
  let seq = 1;
  const timers = new Map();
  const frames = new Map();

  performance.now = () => now;
  function FakeDate(...args) {
    if (!new.target) return new NativeDate(EPOCH + now).toString();
    return args.length ? new NativeDate(...args) : new NativeDate(EPOCH + now);
  }
  FakeDate.prototype = NativeDate.prototype;
  FakeDate.now = () => EPOCH + Math.floor(now);
  FakeDate.parse = NativeDate.parse;
  FakeDate.UTC = NativeDate.UTC;
  window.Date = FakeDate;
  Object.defineProperty(Event.prototype, "timeStamp", { get: () => now, configurable: true });
  try {
    Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => false });
    Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => "visible" });
  } catch {}

  // ---- randomness: a seeded PRNG (mulberry32) behind a scripted queue
  let seed = 0x9e7a15 >>> 0;
  const prng = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randQueue = [];
  const randLog = [];
  Math.random = () => {
    const scripted = randQueue.length > 0;
    const value = scripted ? randQueue.shift() : prng();
    randLog.push({ at: Math.round(now * 1000) / 1000, value, scripted });
    return value;
  };

  // ---- timers, with guards
  const guards = [];
  const suppressed = [];
  const sourceOf = new WeakMap();
  function guardFor(fn) {
    if (!guards.length || typeof fn !== "function") return null;
    let src = sourceOf.get(fn);
    if (src === undefined) {
      try { src = toSource.call(fn); } catch { src = ""; }
      sourceOf.set(fn, src);
    }
    return guards.find((g) => g.re.test(src)) || null;
  }
  const schedule = (fn, ms, args, repeat) => {
    const id = seq++;
    const g = guardFor(fn);
    if (g) {
      suppressed.push({ at: Math.round(now * 1000) / 1000, delay: Number(ms) || 0, label: g.label, kind: repeat ? "interval" : "timeout" });
      return id;
    }
    const delay = Math.max(repeat ? 1 : 0, Number(ms) || 0);
    timers.set(id, { id, at: now + delay, every: repeat ? delay : 0, fn, args });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => schedule(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => schedule(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (cb) => {
    const id = seq++;
    frames.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  window.requestIdleCallback = (cb) => schedule(() => cb({ didTimeout: false, timeRemaining: () => 40 }), 1, [], false);
  window.cancelIdleCallback = window.clearTimeout;

  const call = (fn, args) => {
    try {
      if (typeof fn === "function") fn(...args);
    } catch (error) {
      console.error(error);
    }
  };

  // ---- smooth scrolling on virtual time
  const nativeScrollTo = window.scrollTo.bind(window);
  const nativeIntoView = Element.prototype.scrollIntoView;
  let smooth = null;
  const smoothLog = [];
  const bez = (x1, y1, x2, y2) => (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const at = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
  const easeInOut = bez(0.42, 0, 0.58, 1);
  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  function startSmooth(top, source) {
    const to = Math.max(0, Math.min(maxScroll(), Math.round(top)));
    const from = window.scrollY;
    const dist = Math.abs(to - from);
    if (dist < 1) { smooth = null; return; }
    const dur = Math.max(150, Math.min(700, Math.sqrt(dist) * 12));
    smooth = { from, to, start: now, dur };
    smoothLog.push({ at: Math.round(now * 1000) / 1000, from, to, dur: Math.round(dur), source });
  }
  function tickSmooth() {
    if (!smooth) return;
    const u = Math.min(1, (now - smooth.start) / smooth.dur);
    const y = smooth.from + (smooth.to - smooth.from) * easeInOut(u);
    nativeScrollTo({ top: y, behavior: "instant" });
    if (u >= 1) smooth = null;
  }
  const topOf = (a, b, base) => (a && typeof a === "object" ? (a.top !== undefined ? Number(a.top) + base : window.scrollY) : Number(b) + base);
  window.scrollTo = window.scroll = function (a, b) {
    if (a && typeof a === "object" && a.behavior === "smooth") return startSmooth(topOf(a, b, 0), "scrollTo");
    smooth = null;
    return nativeScrollTo(...arguments);
  };
  const nativeScrollBy = window.scrollBy.bind(window);
  window.scrollBy = function (a, b) {
    if (a && typeof a === "object" && a.behavior === "smooth") return startSmooth(window.scrollY + (Number(a.top) || 0), "scrollBy");
    smooth = null;
    return nativeScrollBy(...arguments);
  };
  Element.prototype.scrollIntoView = function (arg) {
    if (arg && typeof arg === "object" && arg.behavior === "smooth") {
      // the browser's own target: scroll there instantly, read it back, undo it in the same task (never painted)
      const before = window.scrollY;
      nativeIntoView.call(this, { ...arg, behavior: "instant" });
      const target = window.scrollY;
      nativeScrollTo({ top: before, behavior: "instant" });
      return startSmooth(target, "scrollIntoView");
    }
    return nativeIntoView.apply(this, arguments);
  };

  /** Runs every timer due up to now + ms, in order, ticks a smooth scroll, then one animation frame at the new time. */
  function advance(ms) {
    const target = now + ms;
    for (let guard = 0; guard < 100000; guard++) {
      let next = null;
      for (const t of timers.values()) if (t.at <= target && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
      if (!next) break;
      now = Math.max(now, next.at);
      if (next.every) next.at += next.every;
      else timers.delete(next.id);
      call(next.fn, next.args);
    }
    now = target;
    tickSmooth();
    const due = [...frames.values()];
    frames.clear();
    for (const cb of due) call(cb, [now]);
  }

  // ---- animations -----------------------------------------------------------------------------
  const P = Animation.prototype;
  const ct = Object.getOwnPropertyDescriptor(P, "currentTime");
  const nativePause = P.pause;
  const nativePlay = P.play;
  /** Paused by the page itself: never driven, never re-pinned. */
  const appPaused = new WeakSet();
  /** Local time of each animation the clock drives, and the virtual time it was last advanced at. */
  const local = new WeakMap();
  const lastAt = new WeakMap();
  /** Where a CSS-paused animation (animation-play-state: paused) stood when last seen. */
  const frozen = new WeakMap();
  let internal = false;
  const stats = { appPaused: 0, pageSeeks: 0, pagePlays: 0, finished: 0, born: 0, pins: 0 };

  P.pause = function () {
    if (!internal) {
      appPaused.add(this);
      stats.appPaused++;
    }
    return nativePause.call(this);
  };
  P.play = function () {
    const result = nativePlay.call(this);
    if (!internal) {
      appPaused.delete(this);
      const t = Number(ct.get.call(this)) || 0;
      local.set(this, t);
      lastAt.set(this, now);
      stats.pagePlays++;
    }
    return result;
  };
  Object.defineProperty(P, "currentTime", {
    configurable: true,
    enumerable: ct.enumerable,
    get: ct.get,
    set(value) {
      const driven = local.has(this) || this.playState !== "paused";
      if (!internal && !appPaused.has(this) && driven && value !== null && Number.isFinite(Number(value))) {
        local.set(this, Number(value));
        lastAt.set(this, now);
        stats.pageSeeks++;
      }
      ct.set.call(this, value);
    },
  });

  // Web Animations started by the page begin at this virtual moment, paused at local 0 at once
  const nativeAnimate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = nativeAnimate.apply(this, args);
    internal = true;
    try {
      nativePause.call(a);
      ct.set.call(a, 0);
    } finally {
      internal = false;
    }
    local.set(a, 0);
    lastAt.set(a, now);
    stats.born++;
    return a;
  };

  const isScrollDriven = (a) => a.timeline && typeof DocumentTimeline !== "undefined" && !(a.timeline instanceof DocumentTimeline);

  /** Puts every clock-driven animation at its local time for the current virtual time. */
  function pinAnimations() {
    internal = true;
    stats.pins++;
    try {
      for (const a of document.getAnimations()) {
        if (isScrollDriven(a)) continue;
        if (appPaused.has(a)) continue;
        if (a.playState === "finished" || a.playState === "idle") continue;
        let t;
        if (!local.has(a)) {
          // paused by CSS (animation-play-state) and never driven by this clock: leave it frozen
          if (a.playState === "paused") {
            frozen.set(a, Number(ct.get.call(a)) || 0);
            continue;
          }
          t = frozen.has(a) ? frozen.get(a) : 0;
        } else {
          const rate = Number.isFinite(a.playbackRate) ? a.playbackRate : 1;
          t = local.get(a) + (now - (lastAt.get(a) ?? now)) * rate;
        }
        local.set(a, t);
        lastAt.set(a, now);
        if (a.playState !== "paused") nativePause.call(a);
        const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
        const end = timing ? timing.endTime : Infinity;
        if (Number.isFinite(end) && t >= end) {
          ct.set.call(a, end);
          try {
            a.finish();
          } catch {}
          stats.finished++;
          local.delete(a);
          lastAt.delete(a);
        } else ct.set.call(a, Math.max(0, t));
      }
    } finally {
      internal = false;
    }
  }

  // Before filming starts (and between steps) every new animation is pinned on the next real frame,
  // at the virtual time that is standing still, so nothing runs ahead in real time.
  let stepping = false;
  (function holdLoop() {
    if (!stepping) {
      try { pinAnimations(); } catch {}
    }
    realRAF(holdLoop);
  })();

  // ---- view transitions started from script (cross-document ones need no hook: their pseudo
  // animations appear in document.getAnimations() of the new page and are pinned like any other)
  const pendingVT = new Set();
  const nativeSVT = Document.prototype.startViewTransition;
  let vtCount = 0;
  if (typeof nativeSVT === "function") {
    Document.prototype.startViewTransition = function (...args) {
      const transition = nativeSVT.apply(this, args);
      const token = { at: now };
      pendingVT.add(token);
      vtCount++;
      const clear = () => pendingVT.delete(token);
      transition.ready.then(clear, clear);
      transition.finished.then(clear, clear);
      return transition;
    };
  }
  let revealVT = 0;
  window.addEventListener("pagereveal", (e) => { if (e.viewTransition) revealVT++; });

  const onScreen = (r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 2;

  /** Waits (in real time, at most maxMs) for on-screen images that are still loading. */
  function settleImages(maxMs) {
    if (pendingVT.size) return Promise.resolve();
    const pending = [...document.images].filter((i) => i.src && !i.complete && onScreen(i.getBoundingClientRect()));
    if (!pending.length) return Promise.resolve();
    return Promise.race([
      Promise.all(pending.map((i) => new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }))),
      new Promise((r) => realSetTimeout(r, maxMs)),
    ]);
  }

  /** On-screen photos that are not usable: not loaded, broken, or replaced by the critter fallback. */
  function brokenImages() {
    const bad = [...document.images]
      .filter((i) => onScreen(i.getBoundingClientRect()))
      .filter((i) => !i.complete || !(i.naturalWidth > 0))
      .map((i) => i.currentSrc || i.src || "(no src)");
    for (const f of document.querySelectorAll(".media-fallback")) if (onScreen(f.getBoundingClientRect())) bad.push("critter fallback: " + (f.getAttribute("aria-label") || ""));
    return bad;
  }

  /** One real rendering update: pending animation events (finish, animationend, transitionend) are dispatched in it. */
  const realFrame = () => new Promise((r) => realRAF(() => r()));

  window.__vt = {
    get now() {
      return now;
    },
    realWait: (ms) => new Promise((r) => realSetTimeout(r, ms)),
    /** Advances virtual time by ms, settles animations at the new time, lets their events land and images load. */
    async step(ms) {
      stepping = true;
      try {
        pinAnimations();
        advance(ms);
        pinAnimations();
        await realFrame();
        pinAnimations();
        await settleImages(1500);
        await new Promise((r) => realSetTimeout(r, 0));
        pinAnimations();
      } finally {
        stepping = false;
      }
    },
    pinAnimations,
    brokenImages,
    /** The next Math.random() calls return these values, in order. */
    rand(values) {
      randQueue.push(...values);
    },
    /** Never schedule a timer whose callback source matches (logged in suppressed). */
    guard(source, flags, label) {
      guards.push({ re: new RegExp(source, flags || ""), label: label || source });
    },
    get randLog() {
      return randLog.slice();
    },
    get randPending() {
      return randQueue.length;
    },
    get suppressed() {
      return suppressed.slice();
    },
    get smoothLog() {
      return smoothLog.slice();
    },
    get smoothActive() {
      return !!smooth;
    },
    get stats() {
      return { ...stats, timers: timers.size, frames: frames.size, viewTransitions: vtCount, revealTransitions: revealVT };
    },
    get vtPending() {
      return pendingVT.size > 0;
    },
  };
})();
`;
