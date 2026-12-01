#!/usr/bin/env node
/**
 * Films the reel's shots from the running Pet Pals site, frame by frame, under virtual time.
 *
 *   node capture.mjs                         # every 16:9 shot (shots.mjs) → out/shots/16x9/<id>/
 *   node capture.mjs H P --sheet             # only these shots, plus a contact sheet each (1 frame / 0.25 s)
 *   node capture.mjs --aspect 9x16           # the vertical cut's shots (shots-vertical.mjs)
 *   node capture.mjs --workers 2             # shots filmed in parallel (default 3)
 *
 * Needs the site served from the repo root: `python3 -m http.server 8765`. Nothing else is
 * contacted: Fredoka and Inter (Google Fonts) are answered from assets/ (cache them once with
 * `npm run fixtures`; a miss is a hard error), the contact page's Google Maps embed is answered with
 * a flat butter tile, and any other host fails the shot. No request is ever forwarded off this
 * machine, and the site is never written to.
 *
 * Each shot runs in its own browser context with lib/vclock.js installed, so the page only moves
 * when a frame is taken: 16:9 films 180 subframes a second (3 per 60 fps frame, averaged into
 * motion blur by the compositor), 9:16 films 90 (3 per 30 fps frame). Pointer moves, presses,
 * key strokes, scrolls and scripted randomness are applied per subframe from the shot list; the
 * pointer path, the anchors' rects and the live particle count are written to meta.json for the
 * compositor's cursor, camera and transitions, and for the score's sync checks.
 */
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { VCLOCK_SCRIPT } from "./lib/vclock.js";
import { fontCache, ASSETS } from "./fixtures.mjs";
import { PRESS_S } from "./timeline.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(here, "out", "shots");
export const BASE = process.env.SITE_URL ?? "http://localhost:8765";
export { PRESS_S };

/** Per-aspect filming setup. Segment offsets in timeline.mjs are multiples of 1/90 s, so both rates work. */
export const ASPECTS = {
  "16x9": { viewport: { width: 1600, height: 900 }, dsf: 1.5, subFps: 180, touch: false },
  "9x16": { viewport: { width: 432, height: 768 }, dsf: 3, subFps: 90, touch: true },
};

/** The browser, pinned: Playwright's own Chromium build for playwright-core 1.64.1 (r1248, Chrome for Testing 156.0.8078.4). */
export const BROWSER = { channel: "chromium", revision: "1248" };
export const BROWSER_ARGS = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--force-color-profile=srgb", "--hide-scrollbars"];

/** The flat tile that stands in for the Google Maps embed (brief §4.2): butter, nothing on it. */
const MAP_TILE = '<!doctype html><html><head><meta charset="utf-8"><title>map</title></head><body style="margin:0;height:100vh;background:#FFF1C9"></body></html>';
/** The mailto: hand-off timer the clock never schedules (see lib/vclock.js). */
export const HANDOFF_GUARD = { source: "location\\.href\\s*=", flags: "", label: "contact form mailto: hand-off" };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const dragEase = (u) => 1 - Math.pow(1 - u, 3);
const round1 = (v) => Math.round(v * 10) / 10;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

export function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${path.basename(cmd)} exited ${code}: ${err.slice(-600)}`))));
  });
}

// ------------------------------------------------------------------------------------------ data

/**
 * Installs the shot's network layer: fonts from assets/, the map as a flat tile, the site itself
 * from :8765, and nothing else. Returns the request log and the list of failures.
 */
export async function installData(context) {
  const fonts = fontCache();
  const log = [];
  const failures = [];
  const siteHost = new URL(BASE).host;
  await context.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const entry = { method: req.method(), host: url.host, path: url.pathname.length > 80 ? url.pathname.slice(0, 80) + "…" : url.pathname };
    log.push(entry);
    if (url.host === siteHost) {
      if (req.method() !== "GET" && req.method() !== "HEAD") {
        entry.served = "refused";
        failures.push(`${req.method()} ${url.pathname}: the reel never writes to the site`);
        return route.abort("blockedbyclient");
      }
      entry.served = "site";
      return route.continue();
    }
    if (url.host === "fonts.googleapis.com") {
      if (req.url() !== fonts.cssUrl) {
        entry.served = "miss";
        failures.push(`font stylesheet cache miss: ${req.url()}`);
        return route.abort("failed");
      }
      entry.served = "font-css";
      return route.fulfill({ status: 200, body: fonts.css, contentType: "text/css; charset=utf-8", headers: { "access-control-allow-origin": "*", "cache-control": "max-age=31536000" } });
    }
    if (url.host === "fonts.gstatic.com") {
      const hit = fonts.files[req.url()];
      const file = hit ? path.join(ASSETS, hit.file) : null;
      if (!file || !existsSync(file)) {
        entry.served = "miss";
        failures.push(`font cache miss: ${req.url()} (run npm run fixtures)`);
        return route.abort("failed");
      }
      entry.served = "font";
      return route.fulfill({ status: 200, body: readFileSync(file), contentType: "font/woff2", headers: { "access-control-allow-origin": "*", "cache-control": "max-age=31536000" } });
    }
    if (url.host === "www.google.com" && url.pathname.startsWith("/maps/")) {
      entry.served = "map-tile";
      return route.fulfill({ status: 200, body: MAP_TILE, contentType: "text/html; charset=utf-8" });
    }
    entry.served = "blocked";
    failures.push(`the page asked for ${url.host}${url.pathname} (blocked: only :8765, the cached fonts and the map tile are allowed)`);
    return route.abort("blockedbyclient");
  });
  return { log, failures };
}

// ------------------------------------------------------------------------------------- browser

export async function launch() {
  return chromium.launch({ channel: BROWSER.channel, headless: true, args: BROWSER_ARGS });
}

/** Polls from Node in real time, leaving virtual time where it is. */
export async function poll(check, what, timeout = 20000) {
  const started = Date.now();
  for (;;) {
    if (await check().catch(() => false)) return;
    if (Date.now() - started > timeout) throw new Error(`timed out waiting for ${what}`);
    await sleep(25);
  }
}

const destroyed = (e) => /Execution context was destroyed|navigat|Cannot find context|Target page, context or browser has been closed|frame was detached/i.test(String(e?.message ?? e));

/** Helpers a shot's prepare/events receive. */
function makeContext(page, aspect, net) {
  const { subFps } = ASPECTS[aspect];
  const stepMs = 1000 / subFps;
  const ctx = {
    page,
    aspect,
    vars: {},
    stepMs,
    subFps,
    js: (fn, arg) => page.evaluate(fn, arg),
    poll,
    /** One virtual step of ms (navigation-safe). */
    step: (ms = stepMs) => vstep(page, ms, null, net),
    /** Advances virtual time without filming. */
    async preroll(seconds, every = stepMs) {
      let left = Math.round((seconds * 1000) / every);
      while (left > 0) {
        await ctx.step(every);
        left--;
      }
    },
    /** Steps virtual time until the page predicate holds. */
    async until(predicate, what, maxSeconds = 6, arg) {
      for (let i = 0; i < maxSeconds * subFps; i++) {
        if (await page.evaluate(predicate, arg).catch(() => false)) return;
        await ctx.step();
      }
      throw new Error(`timed out waiting for ${what}`);
    },
    /**
     * Waits for the three families (every face of the cached stylesheet and Titan One, loaded up
     * front so no glyph can arrive late) and for every on-screen photo, without moving virtual time.
     */
    async ready(what = "the page", timeout = 30000) {
      const started = Date.now();
      await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => null))));
      for (;;) {
        const s = await page.evaluate(() => ({
          fonts: document.fonts.status === "loaded" && document.fonts.check('40px "Titan One"') && document.fonts.check('700 20px "Fredoka"') && document.fonts.check('400 16px "Inter"'),
          faces: [...document.fonts].filter((f) => f.status !== "loaded").map((f) => `${f.family} ${f.weight} ${f.status}`),
          broken: window.__vt.brokenImages(),
        }));
        if (s.fonts && !s.faces.length && !s.broken.length) return;
        if (Date.now() - started > timeout) throw new Error(`timed out waiting for fonts and photos on ${what}: ${JSON.stringify(s)}`);
        await sleep(25);
      }
    },
    /** Viewport rect of a locator, with its centre. */
    async box(locator) {
      const b = await locator.boundingBox();
      if (!b) throw new Error(`not visible: ${locator}`);
      return { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
    },
    docTop: (selector) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + window.scrollY, selector),
    scrollTo: (y) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y),
    /** Document rect of an element. */
    docRect: (sel, nth = 0) =>
      page.evaluate(([s, n]) => {
        const el = document.querySelectorAll(s)[n];
        if (!el) throw new Error(`no ${s} #${n}`);
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + scrollY + r.height / 2 };
      }, [sel, nth]),
  };
  return ctx;
}

/**
 * One virtual step, safe across a navigation: when the document goes away mid-step (a nav link
 * was followed), wait in real time for the next document's clock and step it instead.
 */
async function vstep(page, ms, scrollTop, net, hx = null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.evaluate(([top, m, h]) => {
        if (top !== null && top !== undefined) window.scrollTo({ top, behavior: "instant" });
        // a horizontal scroller (the phone's pill row), as a finger swipe would move it
        if (h) {
          const el = document.querySelector(h.selector);
          if (el) el.scrollTo({ left: h.left, behavior: "instant" });
        }
        return window.__vt.step(m);
      }, [scrollTop, ms, hx]);
      await drainTransitions(page);
      return;
    } catch (e) {
      if (!destroyed(e)) throw e;
      if (net) net.navigations++;
      await poll(() => page.evaluate(() => !!window.__vt && document.readyState !== "loading"), "the next document's clock", 15000);
      scrollTop = null;
    }
  }
  throw new Error("the page kept navigating during a step");
}

/**
 * After a followed link: wait (real time only) for the next document to commit, for its clock, fonts and
 * on-screen photos, and for its cross-document view transition's pseudo-element animations to exist.
 */
async function waitForNextDocument(page, ctx, committed, seen) {
  const started = Date.now();
  await poll(async () => committed.length > seen, "the followed link to commit", 15000);
  await poll(() => page.evaluate(() => !!window.__vt && !!document.body && document.readyState !== "loading"), "the next document's clock", 15000);
  await ctx.ready("the next page");
  let vt = false;
  const until = Date.now() + 3000;
  while (Date.now() < until) {
    vt = await page.evaluate(() => document.getAnimations().some((a) => (a.effect?.pseudoElement ?? "").startsWith("::view-transition"))).catch(() => false);
    if (vt) break;
    await sleep(20);
  }
  return { url: committed[committed.length - 1], vt, waited: Date.now() - started };
}

/** A view transition started from script waits for its update callback: zero-length steps let it start at this virtual moment. */
async function drainTransitions(page, timeout = 4000) {
  const started = Date.now();
  while (await page.evaluate(() => window.__vt.vtPending).catch(() => false)) {
    if (Date.now() - started > timeout) throw new Error("a view transition never became ready");
    await page.evaluate(() => window.__vt.step(0)).catch(() => {});
    await sleep(6);
  }
}

/** Resolves a pointer target to viewport coordinates. */
async function resolveTarget(ctx, to, current) {
  if (to === "off") return null;
  if (to === "hold") return current ? { ...current } : null;
  if (Array.isArray(to)) return { x: to[0], y: to[1] };
  const p = await to(ctx, current);
  return Array.isArray(p) ? { x: p[0], y: p[1] } : p;
}

/**
 * The pointer at shot time t: cursor keys glide between targets on an eased, gently bowed path
 * (targets resolve when their segment starts; "hold" stays where the pointer is; a key with
 * `follow: true` re-resolves its target on every subframe, for a moving critter), and a drag
 * overrides the keys while it runs.
 */
function makePointer(ctx, cursorKeys = [], drags = []) {
  const keys = [...cursorKeys, ...drags.map((d) => ({ at: d.at + d.dur, to: { dragEnd: d } }))].sort((a, b) => a.at - b.at);
  const resolved = new Map();
  let current = null;
  const target = async (i, live) => {
    const k = keys[i];
    if (k.follow && live) return resolveTarget(ctx, k.to, current);
    if (!resolved.has(i)) {
      const to = k.to;
      resolved.set(i, to && to.dragEnd ? (to.dragEnd.b ? { ...to.dragEnd.b } : current) : await resolveTarget(ctx, to, current));
    }
    return resolved.get(i);
  };
  return async (t) => {
    for (const d of drags) {
      if (t >= d.at - 1e-9 && t <= d.at + d.dur + 1e-9) {
        d.a ??= await resolveTarget(ctx, d.from, current);
        d.b ??= await resolveTarget(ctx, d.to, d.a);
        const u = dragEase(clamp01((t - d.at) / d.dur));
        current = { x: d.a.x + (d.b.x - d.a.x) * u, y: d.a.y + (d.b.y - d.a.y) * u };
        return current;
      }
    }
    if (!keys.length || t < keys[0].at) return (current = null);
    let i = 0;
    while (i + 1 < keys.length && t >= keys[i + 1].at) i++;
    // a follow key holds the pointer on its (moving) target until the next key
    if (keys[i].follow) return (current = await target(i, true));
    const a = await target(i, true);
    if (i + 1 >= keys.length || !a) return (current = a);
    const b = await target(i + 1, true);
    if (!b) return (current = a);
    const u = easeInOut(clamp01((t - keys[i].at) / (keys[i + 1].at - keys[i].at)));
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bow = Math.min(50, len * 0.1) * Math.sin(Math.PI * u);
    current = { x: a.x + dx * u - (dy / len) * bow, y: a.y + dy * u + (dx / len) * bow };
    return current;
  };
}

const ANCHOR_FN = (specs) =>
  Object.fromEntries(
    Object.entries(specs).map(([name, s]) => {
      let els = [...document.querySelectorAll(s.sel)];
      if (s.text) els = els.filter((e) => (e.textContent ?? "").includes(s.text));
      if (s.visible) els = els.filter((e) => e.getClientRects().length > 0 && window.getComputedStyle(e).visibility !== "hidden");
      const el = els[s.nth ?? 0];
      if (!el) return [name, null];
      const r = el.getBoundingClientRect();
      return [name, [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)];
    }),
  );

/** Storage the shot starts with, written before any page script. */
function initScript() {
  return ({ local }) => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      if (local) for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v);
    } catch {}
  };
}

/** A touch point for the 9:16 cut (CDP, so taps are real touch input). */
async function touch(cdp, type, p) {
  await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: p.x, y: p.y, radiusX: 8, radiusY: 8, force: 1 }] });
}

/** Everything the record step reads back per subframe, in one round trip (it also pins anything an input just started). */
const RECORD_FN = ([anchors, full]) => {
  window.__vt.pinAnimations();
  const out = { p: document.querySelectorAll(".fx-particle").length, fonts: document.fonts.status };
  if (full) {
    if (anchors) {
      out.a = Object.fromEntries(
        Object.entries(anchors).map(([name, s]) => {
          let els = [...document.querySelectorAll(s.sel)];
          if (s.text) els = els.filter((e) => (e.textContent ?? "").includes(s.text));
          if (s.visible) els = els.filter((e) => e.getClientRects().length > 0 && window.getComputedStyle(e).visibility !== "hidden");
          const el = els[s.nth ?? 0];
          if (!el) return [name, null];
          const r = el.getBoundingClientRect();
          return [name, [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)];
        }),
      );
    }
    out.broken = window.__vt.brokenImages();
    out.y = Math.round(window.scrollY * 10) / 10;
  }
  return out;
};

/**
 * Films one shot. `shot` fields: path, html (query/hash appended), duration, init { local },
 * css, prepare(ctx), cursor [{at, to, follow}], clicks [t] (activation = release, pressed
 * PRESS_S before), holds [t], drags [{at, from, to, dur}], type [{at, text, every, selector}],
 * keys [{at, key}], events [{at, run}], rand [{at, values}], hold [[from, to]] (clock frozen),
 * scroll(t, ctx), anchors, verify(ctx, meta), fps (override, for the 60 fps fallback).
 */
export async function captureShot(browser, id, shot, { aspect = "16x9", outDir = path.join(OUT, aspect), quiet = false, shotEvery = 1 } = {}) {
  const A = ASPECTS[aspect];
  const subFps = shot.fps ?? A.subFps;
  const stepMs = 1000 / subFps;
  const dir = path.join(outDir, id);
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });

  const context = await browser.newContext({
    viewport: A.viewport,
    deviceScaleFactor: A.dsf,
    isMobile: A.touch,
    hasTouch: A.touch,
    reducedMotion: "no-preference",
    colorScheme: "light",
    serviceWorkers: "block",
    locale: "en-US",
    timezoneId: "UTC",
  });
  await context.addInitScript(VCLOCK_SCRIPT);
  await context.addInitScript(({ source, flags, label }) => window.__vt && window.__vt.guard(source, flags, label), HANDOFF_GUARD);
  await context.addInitScript(initScript(), { local: shot.init?.local ?? { "petpals:favourites": "[]" } });
  const data = await installData(context);

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  const net = { navigations: 0 };
  // every navigation the browser was asked for (a mailto: hand-off would show up here), and every document committed
  const cdp = await context.newCDPSession(page);
  const navRequested = [];
  const committed = [];
  await cdp.send("Page.enable");
  const mainFrameId = (await cdp.send("Page.getFrameTree")).frameTree.frame.id;
  cdp.on("Page.frameRequestedNavigation", (e) => navRequested.push({ url: e.url.slice(0, 120), reason: e.reason, disposition: e.disposition, main: e.frameId === mainFrameId }));
  // documents committed in the main frame (CDP's frameNavigated fires for real commits only, not for history.replaceState)
  cdp.on("Page.frameNavigated", (e) => {
    if (!e.frame.parentId) committed.push(e.frame.url.replace(BASE, ""));
  });
  page.on("popup", (p) => errors.push(`popup opened: ${p.url()}`));

  const started = Date.now();
  const url = BASE + shot.path + (shot.html ?? "");
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const ctx = makeContext(page, aspect, net);
  ctx.id = id;
  const earlyMarks = {};
  ctx.mark = (name, value) => (earlyMarks[name] = value ?? null);
  await poll(() => page.evaluate(() => !!window.__vt && !!document.body), "the clock");
  if (shot.css) await page.addStyleTag({ content: shot.css });
  await ctx.ready(`${id} (${shot.path})`);
  await shot.prepare?.(ctx);
  await ctx.ready(`${id} after prepare`);
  if (!A.touch) await page.mouse.move(A.viewport.width / 2, A.viewport.height + 60);

  const drags = (shot.drags ?? []).map((d) => ({ ...d, state: 0 }));
  const pointerAt = makePointer(ctx, shot.cursor, drags);
  const clicks = [
    ...(shot.clicks ?? []).map((c) => (typeof c === "number" ? { down: r4(c - PRESS_S), up: c, state: 0 } : { down: r4(c.at - PRESS_S), up: c.at, state: 0, nav: !!c.nav })),
    ...(shot.holds ?? []).map((c) => ({ down: c, up: Infinity, state: 0, hold: true })),
  ];
  const strokes = [];
  for (const ty of shot.type ?? []) [...ty.text].forEach((ch, k) => strokes.push({ at: r4(ty.at + k * (ty.every ?? 0.125)), text: ch, selector: ty.selector, done: false }));
  for (const k of shot.keys ?? []) strokes.push({ at: k.at, key: k.key, selector: k.selector, done: false });
  strokes.sort((a, b) => a.at - b.at);
  const events = (shot.events ?? []).map((e) => ({ ...e, done: false }));
  const rands = (shot.rand ?? []).map((r) => ({ ...r, done: false }));
  const holdSpans = shot.hold ?? [];
  const total = Math.round(shot.duration * subFps);
  const meta = {
    id, aspect, fps: subFps, dsf: A.dsf, width: A.viewport.width, height: A.viewport.height, url: shot.path + (shot.html ?? ""),
    input: A.touch ? "touch" : "mouse", browser: `${BROWSER.channel} r${BROWSER.revision} ${browser.version()}`,
    presses: [], drags: [], strokes: [], marks: {}, frames: [],
  };
  ctx.meta = meta;
  Object.assign(meta.marks, earlyMarks);
  ctx.mark = (name, value) => (meta.marks[name] = value ?? r4(ctx.t ?? 0));
  let pressed = false;
  let last = null;
  const failures = [];
  meta.t0 = await page.evaluate(() => window.__vt.now);
  meta.docs = [{ frame: 0, t: 0, url: shot.path + (shot.html ?? "") }];
  let docsSeen = committed.length;
  let frozenSteps = 0;

  for (let i = 0; i < total; i++) {
    const t = i / subFps;
    ctx.t = t;
    // 1. scripted hooks due now (they may wait in real time, never move virtual time)
    for (const e of events) {
      if (!e.done && t >= e.at - 1e-9) {
        e.done = true;
        await e.run(ctx);
      }
    }
    for (const r of rands) {
      if (!r.done && t >= r.at - 1e-9) {
        r.done = true;
        await page.evaluate((v) => window.__vt.rand(v), r.values);
      }
    }
    // 2. scroll, then advance virtual time to t (a held span keeps the clock still)
    const held = holdSpans.some(([a, b]) => t > a + 1e-9 && t <= b + 1e-9);
    if (held) frozenSteps++;
    const y = shot.scroll ? shot.scroll(t, ctx) : null;
    const hx = shot.hscroll ? shot.hscroll(t, ctx) : null;
    await vstep(page, i === 0 || held ? 0 : stepMs, y, net, hx);
    // 3. input at t: whatever it starts begins at local time 0 at t, and its first effects are in this frame
    const m = await pointerAt(t);
    const dragging = drags.some((d) => d.state === 1);
    if (m && (!last || m.x !== last.x || m.y !== last.y)) {
      if (!A.touch || dragging) await page.mouse.move(m.x, m.y);
    }
    last = m;
    for (const c of clicks) {
      if (c.state === 0 && t >= c.down - 1e-9) {
        if (!m) throw new Error(`[${id}] press at ${c.down}s with no pointer on screen`);
        if (A.touch) await touch(cdp, "touchStart", m);
        else await page.mouse.down();
        c.state = 1;
        pressed = true;
        c.at = { x: round1(m.x), y: round1(m.y) };
        if (c.hold) meta.presses.push({ down: r4(c.down), up: null, x: c.at.x, y: c.at.y });
      } else if (c.state === 1 && t >= c.up - 1e-9) {
        if (A.touch) await touch(cdp, "touchEnd", m);
        else await page.mouse.up();
        c.state = 2;
        pressed = false;
        meta.presses.push({ down: r4(c.down), up: r4(c.up), x: c.at.x, y: c.at.y, filmedDown: r4(Math.ceil(c.down * subFps - 1e-6) / subFps), filmedUp: r4(Math.ceil(c.up * subFps - 1e-6) / subFps), ...(c.nav ? { nav: true } : {}) });
        if (c.nav) {
          // a link was followed: virtual time stands still (the old page's snapshot is this subframe) until the
          // next document has committed, its fonts and photos are in and its paw view transition exists; the
          // new document's clock starts at 0 here, so the transition starts on this subframe, every run
          const doc = await waitForNextDocument(page, ctx, committed, docsSeen);
          docsSeen = committed.length;
          meta.docs.push({ frame: i, t: r4(t), url: doc.url, viewTransition: doc.vt, waitedMs: doc.waited });
        }
      }
    }
    for (const d of drags) {
      if (d.state === 0 && t >= d.at - 1e-9) {
        await page.mouse.move(m.x, m.y);
        await page.mouse.down();
        d.state = 1;
        pressed = true;
      } else if (d.state === 1 && t >= d.at + d.dur - 1e-9) {
        await page.mouse.up();
        d.state = 2;
        pressed = false;
        meta.drags.push({ at: d.at, dur: d.dur, from: [round1(d.a.x), round1(d.a.y)], to: [round1(d.b.x), round1(d.b.y)] });
      }
    }
    for (const s of strokes) {
      if (!s.done && t >= s.at - 1e-9) {
        s.done = true;
        if (s.selector) await page.evaluate((sel) => { const el = document.querySelector(sel); if (el && document.activeElement !== el) el.focus({ preventScroll: true }); }, s.selector);
        if (s.key) await page.keyboard.press(s.key);
        else if (/^[\x20-\x7e]$/.test(s.text)) await page.keyboard.type(s.text);
        else await page.keyboard.insertText(s.text);
        meta.strokes.push({ at: r4(s.at), filmed: r4(t), ...(s.key ? { key: s.key } : { text: s.text }) });
      }
    }
    // 4. record and photograph (any font still in flight lands before the still, so no fallback face is ever filmed)
    const full = i % 3 === 0;
    let rec = await page.evaluate(RECORD_FN, [shot.anchors ?? null, full]).catch((e) => (destroyed(e) ? null : Promise.reject(e)));
    if (rec && rec.fonts !== "loaded") {
      await page.evaluate(() => document.fonts.ready);
      meta.marks.fontWaits = (meta.marks.fontWaits ?? 0) + 1;
      rec = await page.evaluate(RECORD_FN, [shot.anchors ?? null, full]);
    }
    const frame = { m: m ? [round1(m.x), round1(m.y), pressed ? 1 : 0] : null, p: rec?.p ?? 0 };
    if (full && rec) {
      if (rec.a) frame.a = rec.a;
      frame.y = rec.y;
      if (rec.broken.length) failures.push(`frame ${i} (${t.toFixed(3)}s): photo not ready or critter fallback: ${rec.broken.slice(0, 3).join(", ")}`);
    }
    meta.frames.push(frame);
    if (i % shotEvery === 0) await page.screenshot({ path: path.join(dir, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    if (!quiet && (i + 1) % (subFps * 2) === 0) console.log(`  [${aspect} ${id}] ${i + 1}/${total} subframes, ${((Date.now() - started) / 1000).toFixed(0)}s`);
  }
  // frame i must be exactly t0 + i steps of virtual time (less held steps); a followed link restarts the clock at 0
  // on the subframe of its release, and nothing else may have stepped the clock behind the loop's back
  const lastDoc = meta.docs[meta.docs.length - 1];
  const elapsed = (await page.evaluate(() => window.__vt.now)) - (meta.docs.length > 1 ? 0 : meta.t0);
  const expected = (total - 1 - lastDoc.frame - (meta.docs.length > 1 ? 0 : frozenSteps)) * stepMs;
  if (net.navigations) failures.push(`${net.navigations} unscripted navigation(s) during the shot`);
  if (committed.length !== meta.docs.length) failures.push(`documents committed (${committed.length}) do not match the links followed (${meta.docs.length - 1})`);
  if (Math.abs(elapsed - expected) > 0.01) failures.push(`virtual time drifted: ${elapsed.toFixed(3)} ms elapsed on the last document, expected ${expected.toFixed(3)}`);

  meta.network = data.log;
  meta.navigations = { requested: navRequested, committed, inShot: net.navigations };
  meta.rand = await page.evaluate(() => window.__vt.randLog);
  meta.suppressed = await page.evaluate(() => window.__vt.suppressed);
  meta.smooth = await page.evaluate(() => window.__vt.smoothLog);
  meta.vtStats = await page.evaluate(() => window.__vt.stats);
  meta.fonts = await page.evaluate(() => ({
    status: document.fonts.status,
    titan: document.fonts.check('40px "Titan One"'),
    fredoka: document.fonts.check('700 20px "Fredoka"'),
    inter: document.fonts.check('400 16px "Inter"'),
  }));
  meta.storage = await page.evaluate(() => { try { return localStorage.getItem("petpals:favourites"); } catch { return null; } });
  meta.captureSeconds = Math.round((Date.now() - started) / 100) / 10;
  if (shot.verify) {
    try {
      await shot.verify(ctx, meta);
    } catch (e) {
      failures.push(`verify: ${e.message ?? e}`);
    }
  }
  await context.close();

  const problems = [...data.failures, ...failures];
  if (!meta.fonts.titan || !meta.fonts.fredoka || !meta.fonts.inter) problems.push(`fonts not loaded: ${JSON.stringify(meta.fonts)}`);
  const mail = navRequested.filter((n) => /^mailto:/i.test(n.url));
  const stray = navRequested.filter((n) => n.main && !/^http:\/\/localhost:8765\//.test(n.url));
  if (stray.length) problems.push(`the main frame was asked to navigate off the site: ${JSON.stringify(stray)}`);
  if (mail.length) problems.push(`a mailto: navigation was requested: ${JSON.stringify(mail)}`);
  meta.errors = errors;
  meta.problems = problems;
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
  if (problems.length) throw new Error(`[${aspect} ${id}] ${problems.join("; ")}`);
  if (!quiet) console.log(`  [${aspect} ${id}] done: ${total} subframes in ${meta.captureSeconds}s${errors.length ? ` (page errors: ${errors.length}: ${errors.slice(0, 2).join(" | ")})` : ""}`);
  return { dir, meta };
}

/** One frame every 0.25 s of a captured shot, tiled for review. */
export async function sheet(id, { aspect = "16x9", outDir = path.join(OUT, aspect), every = 0.25, cols } = {}) {
  const dir = path.join(outDir, id);
  const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf8"));
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".jpg")).sort();
  const stride = Math.max(1, Math.round(every * meta.fps));
  const pick = files.filter((f) => Number(f.slice(0, 5)) % stride === 0);
  const tmp = path.join(outDir, `${id}-sheet-src`);
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp);
  await Promise.all(pick.map((f, i) => fs.copyFile(path.join(dir, f), path.join(tmp, `${String(i).padStart(3, "0")}.jpg`))));
  const portrait = meta.height > meta.width;
  const c = cols ?? (portrait ? 8 : 5);
  const rows = Math.ceil(pick.length / c);
  const scale = portrait ? "216:384" : "480:270";
  const file = path.join(outDir, `${id}-sheet.jpg`);
  await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(tmp, "%03d.jpg"), "-vf", `scale=${scale},tile=${c}x${rows}:padding=6:margin=6:color=0x17233D`, "-frames:v", "1", file]);
  await fs.rm(tmp, { recursive: true, force: true });
  return file;
}

export async function captureShots(SHOTS, ids, { aspect = "16x9", workers = 3, sheets = false, draft = false } = {}) {
  const outDir = draft ? path.join(here, "out", "draft", aspect) : path.join(OUT, aspect);
  await fs.mkdir(outDir, { recursive: true });
  const browser = await launch();
  const results = [];
  const failures = [];
  try {
    const queue = [...ids];
    await Promise.all(
      [...Array(Math.min(workers, queue.length))].map(async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          console.log(`shot ${aspect} ${id}: ${SHOTS[id].duration}s`);
          const every = draft ? Math.round(ASPECTS[aspect].subFps * 0.25) : 1;
          let ok = false;
          for (let take = 1; take <= 3 && !ok; take++) {
            try {
              results.push(await captureShot(browser, id, SHOTS[id], { aspect, outDir, shotEvery: every }));
              ok = true;
            } catch (e) {
              const msg = e.message ?? String(e);
              // a photo that failed to load (the site swaps in its "Photo coming soon" critter) is a failed take: re-take it
              const retake = take < 3 && /critter fallback|photo not ready|waiting for fonts and photos/.test(msg);
              console.error(`  ${retake ? `take ${take} failed, re-taking` : "FAILED"}: ${msg}`);
              if (!retake) failures.push(msg);
              if (!retake) break;
            }
          }
          if (!ok) continue;
          if (sheets) console.log(`  sheet: ${await sheet(id, { aspect, outDir })}`);
        }
      }),
    );
  } finally {
    await browser.close();
  }
  if (failures.length) throw new Error(`${failures.length} shot(s) failed:\n${failures.join("\n")}`);
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const value = (n) => {
    const i = argv.indexOf(n);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const aspect = value("--aspect") ?? "16x9";
  if (!ASPECTS[aspect]) throw new Error(`--aspect must be ${Object.keys(ASPECTS).join(" or ")}`);
  const { SHOTS } = await import(aspect === "9x16" ? "./shots-vertical.mjs" : "./shots.mjs");
  const flagValues = new Set([value("--aspect"), value("--workers")].filter(Boolean));
  const ids = argv.filter((a) => !a.startsWith("--") && !flagValues.has(a));
  for (const id of ids) if (!SHOTS[id]) throw new Error(`unknown shot ${id}; choose from ${Object.keys(SHOTS).join(", ")}`);
  if (argv.includes("--sheet-only")) {
    for (const id of ids.length ? ids : Object.keys(SHOTS)) console.log(await sheet(id, { aspect }));
  } else {
    await captureShots(SHOTS, ids.length ? ids : Object.keys(SHOTS), {
      aspect,
      workers: value("--workers") ? Number(value("--workers")) : Math.max(1, Math.min(3, os.cpus().length - 4)),
      sheets: argv.includes("--sheet") || argv.includes("--draft"),
      draft: argv.includes("--draft"),
    }).catch((e) => {
      console.error(e.message ?? e);
      process.exit(1);
    });
  }
}
