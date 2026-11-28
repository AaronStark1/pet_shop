/**
 * Helpers shared by the shot lists (shots.mjs, shots-vertical.mjs) and the smoke run (smoke.mjs).
 */

/** Centre of a Playwright locator, nudged by (dx, dy): a cursor target resolved when its segment starts. */
export const centre = (locate, dx = 0, dy = 0) => async (ctx) => {
  const b = await ctx.box(locate(ctx.page));
  return [b.cx + dx, b.cy + dy];
};

/** A point inside the first element matching a CSS selector, as fractions of its box (viewport coordinates, read live). */
export const within = (selector, fx = 0.5, fy = 0.5, nth = 0) => async (ctx) =>
  ctx.js(([s, x, y, n]) => {
    const el = document.querySelectorAll(s)[n];
    if (!el) throw new Error(`no ${s} #${n}`);
    const r = el.getBoundingClientRect();
    return [r.x + r.width * x, r.y + r.height * y];
  }, [selector, fx, fy, nth]);

/** Where an element's point will be once the page has scrolled to `scrollY` (document coordinates minus that scroll). */
export const atScroll = (selector, scrollY, fx = 0.5, fy = 0.5, nth = 0) => async (ctx) => {
  const y = typeof scrollY === "function" ? scrollY(ctx) : scrollY;
  return ctx.js(([s, x, fy2, n, sy]) => {
    const el = document.querySelectorAll(s)[n];
    if (!el) throw new Error(`no ${s} #${n}`);
    const r = el.getBoundingClientRect();
    return [r.x + r.width * x, r.y + window.scrollY - sy + r.height * fy2];
  }, [selector, fx, fy, nth, y]);
};

/** Clicks an element from page script (no pointer): where the shot needs the site's action, not a hand. */
export const clickJs = (selector, text) => (ctx) =>
  ctx.js(
    ([s, t]) => {
      const el = [...document.querySelectorAll(s)].find((e) => !t || e.textContent.trim() === t);
      if (!el) throw new Error(`nothing to click: ${s} ${t ?? ""}`);
      el.click();
    },
    [selector, text ?? null],
  );

/** An eased scroll from document y a to b over shot seconds [t0, t1]; `hz` quantises it to a display rate (a real 60 Hz scroll). */
export function glide(t0, t1, a, b, { hz = 0, ease = "inOut" } = {}) {
  const f = ease === "out" ? (u) => 1 - Math.pow(1 - u, 3) : (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  return (t) => {
    let tt = t;
    if (hz) tt = Math.floor(t * hz + 1e-6) / hz;
    const u = Math.min(1, Math.max(0, (tt - t0) / (t1 - t0)));
    const A = typeof a === "function" ? a() : a, B = typeof b === "function" ? b() : b;
    return Math.round((A + (B - A) * f(u)) * 100) / 100;
  };
}

/**
 * Scripted Math.random values for one motion.js burst of `count` particles: per particle the site
 * draws angle jitter, distance, spin, size (in that order), then the duration jitter. `life` (0–1)
 * picks the duration: 900 ms + life × 300 ms for the default burst.
 */
export function burstValues(count, { jitter = 0.5, reach = [0.55, 0.85], spin = [0.25, 0.75], size = [0.45, 0.75], life = 0 } = {}) {
  const out = [];
  const lerp = (r, k) => r[0] + (r[1] - r[0]) * k;
  for (let i = 0; i < count; i++) {
    // golden-ratio spread: even, never random-looking clumps
    const k = (i * 0.618034) % 1;
    out.push(jitter === 0.5 ? 0.5 : jitter, lerp(reach, k), lerp(spin, 1 - k), lerp(size, (k + 0.37) % 1), typeof life === "function" ? life(i) : life);
  }
  return out;
}
