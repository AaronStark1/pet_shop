/**
 * The site's motion maths, for the reel's compositor (reel.html), its score (lib/score.js) and its
 * checks. A plain ES module: it runs in Node and in the page.
 *
 *  - pawSize(u, vmax)   index.css §0 @keyframes vt-paw: --paw 2px → 62vmax at 52 % (cubic-bezier(.2,.8,.3,1))
 *                       → 340vmax at 100 % (cubic-bezier(.6,0,.9,.5)); the animation itself is linear, 760 ms
 *  - PAW                the mask's five ellipses (pad + four toes), in units of --paw, about (50 %, 60 %)
 *  - cubicBezier        the bisection solver CSS-style easings need (ported from cook-with-me lib/cover.js)
 *  - cover(t)           the reel's coverage curve for irises and the deal (cook-with-me's measured wipe
 *                       curve: slow start, a rush through 58 %, a long soft landing)
 *  - EASE_OUT, EASE_SPRING  motion.js / index.css tokens (.16,1,.3,1) and (.34,1.56,.64,1)
 */

// ---- cubic-bezier, solved by bisection -------------------------------------------------------
export function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** Time (0–1) at which an increasing easing reaches `progress`. */
export function invertEasing(ease, progress) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < progress) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const EASE_OUT = cubicBezier(0.16, 1, 0.3, 1);
export const EASE_SPRING = cubicBezier(0.34, 1.56, 0.64, 1);
export const EASE_IN_OUT = cubicBezier(0.42, 0, 0.58, 1);

// ---- the paw view transition (index.css §0) ---------------------------------------------------
const PAW_A = cubicBezier(0.2, 0.8, 0.3, 1);
const PAW_B = cubicBezier(0.6, 0, 0.9, 0.5);
export const PAW_MS = 760;
export const PAW_RUSH = 0.52;
/** --paw in px at progress u (0–1) of the 760 ms run, for a viewport whose vmax is `vmax` px. */
export function pawSize(u, vmax) {
  if (u <= 0) return 2;
  if (u < PAW_RUSH) return 2 + (62 * vmax - 2) * PAW_A(u / PAW_RUSH);
  if (u < 1) return 62 * vmax + (340 - 62) * vmax * PAW_B((u - PAW_RUSH) / (1 - PAW_RUSH));
  return 340 * vmax;
}
/** The mask's ellipses: [dx, dy, rx, ry] in units of --paw, relative to the centre at (50 %, 60 %). */
export const PAW = [
  [0, 0, 0.3, 0.25],
  [-0.13, -0.44, 0.095, 0.125],
  [0.13, -0.44, 0.095, 0.125],
  [-0.34, -0.27, 0.085, 0.115],
  [0.34, -0.27, 0.085, 0.115],
];
export const PAW_CENTRE = [0.5, 0.6];

// ---- the coverage curve (irises, the deal, wipes of drawn type) --------------------------------
const CT = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
const CC = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1];
const smooth = (k) => 3 * k * k - 2 * k * k * k;
/** Coverage at t (both 0–1): slow start, a rush through the middle, a long soft landing. */
export function cover(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let i = 0;
  while (CT[i + 1] < t) i++;
  return CC[i] + (CC[i + 1] - CC[i]) * smooth((t - CT[i]) / (CT[i + 1] - CT[i]));
}
/** d cover / d t (numerical). */
export function coverRate(t, h = 1e-4) {
  return (cover(Math.min(1, t + h)) - cover(Math.max(0, t - h))) / (Math.min(1, t + h) - Math.max(0, t - h));
}
/** Where cover() rushes fastest. */
export const COVER_RUSH = (() => {
  let best = 0, at = 0;
  for (let i = 1; i < 4000; i++) {
    const t = i / 4000, r = coverRate(t);
    if (r > best) { best = r; at = t; }
  }
  return at;
})();

/**
 * The whoosh's gain envelope for a transition whose rush is at `rush` of its run: cover()'s rate,
 * time-warped so its peak lands exactly on the rush (the paw's 52 %, an iris's 58.3 %).
 */
export function whooshGain(u, rush) {
  const w = u <= rush ? (u / rush) * COVER_RUSH : COVER_RUSH + ((u - rush) / (1 - rush)) * (1 - COVER_RUSH);
  return coverRate(Math.min(1, Math.max(0, w)));
}
