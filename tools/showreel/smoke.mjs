#!/usr/bin/env node
/**
 * Proves the virtual clock and the data layer before any real shot is filmed (brief §5.1 / §12.1).
 *
 *   npm run smoke              # every case → out/smoke/<case>/ + <case>-sheet.jpg, then a verdict per case
 *   node smoke.mjs a d         # only these cases
 *
 * Each case films ~3–4 s at the 16:9 setup (1600×900, DSF 1.5, 180 subframes/s; a still every
 * 15th subframe, enough for a 4-per-second sheet) and then checks the page state:
 *   a  a filter click (CATS): the FLIP finishes; four cat cards, none hidden or mid-glide
 *   b  the mascot's 5th click: the full 22-piece confetti shower; every particle removed by the end
 *   c  a nav link (Services → About): the paw view transition completes; no pseudo-elements left
 *   d  the contact submit: envelope + confetti, the site's own status text, no mailto: navigation
 *   e  the contact prefill (?service=grooming&pet=Siamese): Grooming selected, the message written,
 *      the form card scrolled into view on virtual time
 *   f  a scroll on the home page: reveals fire, the marquee speeds up then settles, the scroll pup trots
 */
import path from "node:path";
import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, captureShot, sheet } from "./capture.mjs";
import { centre, within, burstValues, glide } from "./lib/shot-helpers.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "out", "smoke");
const results = {};
const check = (name, ok, detail) => {
  (results[name] ??= []).push({ ok: !!ok, detail });
};
const SAMPLE = { name: "Ava Paw", email: "ava@example.com", pet: "Siamese", message: "Hello! I am interested in adopting…" };

const CASES = {
  a: {
    path: "/pets.html",
    duration: 3,
    async prepare(ctx) {
      // the toolbar just under the fixed header, the first row of cards below it
      await ctx.scrollTo(Math.round((await ctx.docTop(".pets-toolbar")) - 110));
      await ctx.preroll(1.2);
      await ctx.ready("the catalog");
    },
    cursor: [
      { at: 0, to: [1300, 860] },
      { at: 0.35, to: centre((p) => p.locator('.filter-pill[data-filter="cats"]')) },
      { at: 2.9, to: "hold" },
    ],
    clicks: [0.56],
    events: [{ at: 0.75, run: async (ctx) => ctx.mark("midGlide", await ctx.js(() => document.getAnimations().filter((a) => a.effect?.target?.classList?.contains("pet-card")).length)) }],
    async verify(ctx, meta) {
      const s = await ctx.js(() => {
        const cards = [...document.querySelectorAll(".pets-grid .pet-card")];
        const shown = cards.filter((c) => !c.hidden && !c.closest(".pets-category").hidden);
        return {
          shown: shown.map((c) => c.dataset.name),
          // at rest = fully opaque and untranslated (the card's own tilt perspective() matrix is its resting transform)
          stuck: shown.filter((c) => { const m = new DOMMatrix(getComputedStyle(c).transform); return getComputedStyle(c).opacity !== "1" || Math.abs(m.m41) > 0.01 || Math.abs(m.m42) > 0.01 || Math.abs(m.m11 - 1) > 1e-4; }).map((c) => c.dataset.name),
          running: shown.flatMap((c) => c.getAnimations()).filter((a) => a.playState !== "finished").length,
          pressed: document.querySelector('.filter-pill[aria-pressed="true"]')?.dataset.filter,
          status: document.getElementById("filter-status")?.textContent,
        };
      });
      check("a", s.shown.join() === "Persian,Siamese,British Shorthair,Bengal", `cards shown: ${s.shown.join(", ")}`);
      check("a", !s.stuck.length && !s.running, `cards not at rest: ${s.stuck.join(", ") || "none"}; card animations unfinished: ${s.running}; FLIP animations seen mid-glide: ${meta.marks.midGlide}`);
      check("a", s.pressed === "cats" && /Showing 4 cats/.test(s.status ?? ""), `pill: ${s.pressed}; live status: "${s.status}"`);
    },
  },

  b: {
    path: "/index.html",
    duration: 4.2,
    async prepare(ctx) {
      await ctx.preroll(2.6); // the intro (word-pop, floats, mascot hop-in) has played
    },
    cursor: [
      { at: 0, to: [1380, 860] },
      { at: 0.25, to: within(".hero-mascot", 0.5, 0.4) },
      { at: 4.1, to: "hold" },
    ],
    // presses on the reel's rhythm (0.5, 1.0, 1.25, 1.5, 2.0), releases 60 ms later
    clicks: [0.56, 1.06, 1.31, 1.56, 2.06],
    rand: [
      { at: 0.5, values: burstValues(8, { life: 0.2 }) },
      { at: 1.0, values: burstValues(8, { life: 0 }) },
      { at: 1.25, values: burstValues(8, { life: 0.3 }) },
      { at: 1.5, values: burstValues(8, { life: 0.3 }) },
      { at: 2.0, values: burstValues(22, { reach: [0.45, 0.95], life: (i) => (i % 5) / 4 }) },
    ],
    events: [{ at: 2.07, run: async (ctx) => ctx.mark("afterFifth", await ctx.js(() => document.querySelectorAll(".fx-particle").length)) }],
    async verify(ctx, meta) {
      const left = await ctx.js(() => document.querySelectorAll(".fx-particle").length);
      const scripted = meta.rand.filter((r) => r.scripted).length;
      check("b", meta.marks.afterFifth >= 38, `particles on screen right after the 5th click: ${meta.marks.afterFifth} (16 from clicks 3–4 + 22 confetti expected)`);
      check("b", left === 0, `particles left at the end: ${left}`);
      check("b", scripted === 4 * 40 + 110 && meta.rand.length >= scripted, `Math.random: ${meta.rand.length} calls, ${scripted} from the scripted queue (expected 270)`);
    },
  },

  c: {
    path: "/services.html",
    duration: 3,
    async prepare(ctx) {
      await ctx.preroll(1.0);
    },
    cursor: [
      { at: 0, to: [900, 500] },
      { at: 0.3, to: centre((p) => p.locator('.site-header a[href="./about.html"]').first()) },
      { at: 2.9, to: "hold" },
    ],
    clicks: [{ at: 0.56, nav: true }],
    events: [
      { at: 0.9, run: async (ctx) => ctx.mark("vtMid", await ctx.js(() => ({ path: location.pathname, vt: document.getAnimations().filter((a) => (a.effect?.pseudoElement ?? "").startsWith("::view-transition")).map((a) => `${a.effect.pseudoElement}:${a.animationName ?? ""}@${Math.round(a.currentTime)}`) })).catch((e) => String(e))) },
    ],
    async verify(ctx, meta) {
      const s = await ctx.js(() => ({
        path: location.pathname,
        vtAnims: document.getAnimations().filter((a) => (a.effect?.pseudoElement ?? "").startsWith("::view-transition")).length,
        reveal: window.__vt.stats.revealTransitions,
        title: document.querySelector("h1")?.textContent?.trim(),
      }));
      check("c", s.path === "/about.html" && meta.docs.length === 2 && meta.docs[1].viewTransition, `landed on ${s.path} ("${s.title}"); documents: ${JSON.stringify(meta.docs)}`);
      check("c", s.reveal >= 1, `pagereveal with a view transition: ${s.reveal}; mid-transition: ${JSON.stringify(meta.marks.vtMid)}`);
      check("c", s.vtAnims === 0, `view-transition animations left at the end: ${s.vtAnims}`);
    },
  },

  d: {
    path: "/contact.html",
    duration: 3.2,
    async prepare(ctx) {
      await ctx.scrollTo(Math.round((await ctx.docTop(".form-card")) - 120));
      await ctx.preroll(1.0);
      // the sample note, typed in through the DOM (never posted anywhere)
      await ctx.page.fill("#name", SAMPLE.name);
      await ctx.page.fill("#email", SAMPLE.email);
      await ctx.page.fill("#pet-type", SAMPLE.pet);
      await ctx.page.selectOption("#inquiry-type", "adoption");
      await ctx.page.fill("#message", SAMPLE.message);
      await ctx.js(() => document.activeElement?.blur());
      await ctx.preroll(0.5);
    },
    cursor: [
      { at: 0, to: [900, 860] },
      { at: 0.3, to: centre((p) => p.locator(".form-submit")) },
      { at: 3.1, to: "hold" },
    ],
    clicks: [0.56],
    // the press stamps a paw (1 value), the submit throws the confetti (22 × 5 values)
    rand: [{ at: 0.45, values: [0.5, ...burstValues(22, { reach: [0.45, 0.95], life: (i) => (i % 5) / 4 })] }],
    events: [{ at: 0.8, run: async (ctx) => ctx.mark("mid", await ctx.js(() => ({ sent: document.querySelector(".form-cat")?.classList.contains("is-sent"), particles: document.querySelectorAll(".fx-particle").length }))) }],
    async verify(ctx, meta) {
      const s = await ctx.js(() => ({
        href: location.href,
        status: document.getElementById("form-status")?.textContent?.trim(),
        statusHidden: document.getElementById("form-status")?.hidden,
      }));
      check("d", meta.marks.mid?.sent && meta.marks.mid?.particles >= 20, `0.24 s after the submit: envelope ${meta.marks.mid?.sent ? "up" : "DOWN"}, ${meta.marks.mid?.particles} confetti particles`);
      check("d", /^Opening your email app with this message ready to send\./.test(s.status ?? "") && !s.statusHidden, `status: "${s.status}"`);
      const mail = meta.navigations.requested.filter((n) => /^mailto:/i.test(n.url));
      const main = meta.navigations.requested.filter((n) => n.main);
      check("d", meta.suppressed.some((x) => /mailto/.test(x.label)) && !mail.length && !main.length && s.href.endsWith("/contact.html") && meta.navigations.committed.length === 1,
        `hand-off timer suppressed: ${JSON.stringify(meta.suppressed)}; navigations requested: main frame ${main.length}, map iframe ${meta.navigations.requested.length - main.length}, mailto: ${mail.length}; documents committed: ${JSON.stringify(meta.navigations.committed)}; still on ${new URL(s.href).pathname}`);
    },
  },

  e: {
    path: "/contact.html",
    html: "?service=grooming&pet=Siamese",
    duration: 2.5,
    anchors: { card: { sel: ".form-card" } },
    async verify(ctx, meta) {
      const s = await ctx.js(() => {
        const f = document.getElementById("contact-form");
        const r = f.closest(".form-card").getBoundingClientRect();
        return { inquiry: f.elements["inquiry-type"].value, pet: f.elements["pet-type"].value, message: f.elements.message.value, centre: Math.round(r.top + r.height / 2), vh: innerHeight, y: Math.round(scrollY) };
      });
      check("e", s.inquiry === "grooming" && s.pet === "Siamese", `inquiry: ${s.inquiry}; pet: ${s.pet}`);
      check("e", /^Hello! I am interested in adopting \/ inquiring about the Siamese\./.test(s.message), `message: "${s.message}"`);
      const ys = meta.frames.filter((f) => f.y !== undefined).map((f) => f.y);
      check("e", meta.smooth.length === 1 && meta.smooth[0].source === "scrollIntoView" && ys[0] === 0 && ys.at(-1) === s.y && new Set(ys).size > 5,
        `smooth scroll on virtual time: ${JSON.stringify(meta.smooth)}; scrollY ${ys[0]} → ${ys.at(-1)} through ${new Set(ys).size} positions; card centre at ${s.centre} px of ${s.vh}`);
    },
  },

  f: {
    path: "/index.html",
    duration: 3,
    async prepare(ctx) {
      await ctx.preroll(2.6);
    },
    // a real 60 Hz scroll (one position per display frame), 0 → 700 px over 0.5–1.2 s
    scroll: glide(0.5, 1.2, 0, 700, { hz: 60 }),
    events: [
      { at: 0.95, run: async (ctx) => ctx.mark("during", await ctx.js(() => ({ rate: document.querySelector(".marquee-track").getAnimations()[0]?.playbackRate, trot: document.querySelector(".scroll-pup")?.classList.contains("is-trotting"), pup: document.querySelector(".scroll-pup")?.style.transform }))) },
    ],
    async verify(ctx, meta) {
      const s = await ctx.js(() => ({
        rate: document.querySelector(".marquee-track").getAnimations()[0]?.playbackRate,
        trot: document.querySelector(".scroll-pup")?.classList.contains("is-trotting"),
        revealed: [...document.querySelectorAll(".intro-copy [data-reveal]")].filter((e) => e.classList.contains("is-visible")).length,
        reveals: document.querySelectorAll(".intro-copy [data-reveal]").length,
        marqueeT: Math.round(document.querySelector(".marquee-track").getAnimations()[0]?.currentTime ?? -1),
      }));
      check("f", meta.marks.during?.rate > 1.5 && s.rate === 1, `marquee playbackRate mid-scroll ${meta.marks.during?.rate?.toFixed?.(2)}, at rest ${s.rate} (marquee at ${s.marqueeT} ms)`);
      check("f", meta.marks.during?.trot && !s.trot && /translateX\(\d/.test(meta.marks.during?.pup ?? ""), `scroll pup mid-scroll: trotting=${meta.marks.during?.trot}, ${meta.marks.during?.pup}; at rest: trotting=${s.trot}`);
      check("f", s.revealed === s.reveals && s.reveals > 0, `intro reveals fired: ${s.revealed}/${s.reveals}`);
    },
  },
};

const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ids = only.length ? only : Object.keys(CASES);
await fs.mkdir(OUT, { recursive: true });
const browser = await launch();
try {
  for (const id of ids) {
    const shot = CASES[id];
    const started = Date.now();
    try {
      const { meta } = await captureShot(browser, id, shot, { aspect: "16x9", outDir: OUT, quiet: true, shotEvery: 15 });
      if (meta.errors.length) check(id, true, `page errors (informational): ${meta.errors.slice(0, 3).join(" | ")}`);
      check(id, true, `network: ${meta.network.length} requests (${[...new Set(meta.network.map((r) => r.served))].join(", ")}); clock stats ${JSON.stringify(meta.vtStats)}`);
      console.log(`case ${id}: filmed in ${((Date.now() - started) / 1000).toFixed(0)}s; sheet ${await sheet(id, { outDir: OUT })}`);
    } catch (e) {
      check(id, false, `capture failed: ${e.message}`);
      try { console.log(`case ${id}: sheet ${await sheet(id, { outDir: OUT })}`); } catch {}
    }
  }
} finally {
  await browser.close();
}
let failed = 0;
for (const id of ids) {
  const list = results[id] ?? [{ ok: false, detail: "no checks ran" }];
  const ok = list.every((r) => r.ok);
  if (!ok) failed++;
  console.log(`\n${ok ? "PASS" : "FAIL"} ${id}`);
  for (const r of list) console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.detail}`);
}
await fs.writeFile(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
