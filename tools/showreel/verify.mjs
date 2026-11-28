#!/usr/bin/env node
/**
 * The reel's acceptance checks (brief §11), with the numbers.
 *
 *   node verify.mjs                       # 16:9: specs, durations, loudness, sync, fonts, network, house rules, determinism
 *   node verify.mjs --aspect 9x16         # the vertical cut
 *   node verify.mjs --determinism-shot P  # also compare this shot's anchors with out/debug/<id>-meta-run1.json
 *
 * Writes out/verify-<aspect>.json and exits non-zero when a check fails.
 */
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import ffmpegPath from "ffmpeg-static";
import { chromium } from "playwright-core";
import * as TL from "./timeline.mjs";
import { whooshGain } from "./lib/paw.js";
import { serve, openPages, frame, TARGETS, loudness } from "./render.mjs";
import { siteHashes, fontCache, ASSETS, SITE_CODE } from "./fixtures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const argv = process.argv.slice(2);
const value = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 ? argv[i + 1] : undefined;
};
const aspect = value("--aspect") ?? "16x9";
const T = TARGETS[aspect];
const FPS = TL.FPS[aspect];
const frameS = 1 / FPS;
const { SEGMENTS, CUTS, APP_PAWS } = TL.edit(aspect);
const results = [];
const check = (id, ok, detail, data) => {
  results.push({ id, ok: !!ok, detail, data });
  console.log(`${ok ? "PASS" : "FAIL"} ${id}: ${detail}`);
};

function ffmpeg(args) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath, ["-hide_banner", ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", () => resolve(out));
  });
}

async function probe(file) {
  const info = await ffmpeg(["-i", file]);
  const v = info.match(/Video: (\w+) \((\w+)\)[^,]*, (\w+)\(([^)]*)\)[^,]*, (\d+)x(\d+).*?, ([\d.]+) kb\/s.*?, ([\d.]+) fps/);
  const a = info.match(/Audio: (\w+) \((\w+)\)[^,]*, (\d+) Hz, (\w+)[^,]*, \w+, (\d+) kb\/s/);
  const vf = (await ffmpeg(["-i", file, "-map", "0:v", "-f", "null", "-"])).match(/frame=\s*(\d+)/g)?.pop();
  const af = await ffmpeg(["-i", file, "-map", "0:a", "-af", "astats=metadata=0:reset=0", "-f", "null", "-"]);
  const samples = Number(af.match(/Number of samples:\s*(\d+)/)?.[1] ?? NaN);
  return {
    codec: v?.[1], profile: v?.[2], pix: v?.[3], color: v?.[4], w: Number(v?.[5]), h: Number(v?.[6]), videoKbps: Number(v?.[7]), fps: Number(v?.[8]),
    audio: a ? { codec: a[1], profile: a[2], rate: Number(a[3]), layout: a[4], kbps: Number(a[5]) } : null,
    videoFrames: Number(vf?.match(/\d+/)?.[0]),
    audioSeconds: samples / Number(a?.[3] ?? 48000),
    bytes: (await fs.stat(file)).size,
    duration: info.match(/Duration: ([\d:.]+)/)?.[1],
    bitrate: Number(info.match(/bitrate: (\d+) kb\/s/)?.[1]),
  };
}

async function main() {
  const files = aspect === "16x9" ? [T.file, T.web] : [T.file];
  const specs = { [T.file]: aspect === "16x9" ? { w: 1920, h: 1080, fps: 60 } : { w: 1080, h: 1920, fps: 30 } };
  if (T.web) specs[T.web] = { w: 1280, h: 720, fps: 30 };

  // 1 + 2 + 10: durations, specs, loudness
  for (const f of files) {
    const p = await probe(f);
    const s = specs[f];
    const name = path.relative(root, f);
    const vDur = p.videoFrames / p.fps;
    check(`1 duration ${name}`, Math.abs(vDur - TL.DURATION) <= 1 / p.fps + 1e-9 && Math.abs(p.audioSeconds - vDur) <= 1 / p.fps + 1e-9,
      `video ${p.videoFrames} frames = ${vDur.toFixed(3)} s, audio ${p.audioSeconds.toFixed(3)} s (container ${p.duration})`, p);
    const colorOk = /tv, bt709/.test(p.color ?? "");
    check(`2 spec ${name}`, p.w === s.w && p.h === s.h && p.fps === s.fps && p.codec === "h264" && p.profile === "High" && p.pix === "yuv420p" && colorOk && p.audio?.codec === "aac" && p.audio?.rate === 48000 && p.audio?.layout === "stereo",
      `${p.w}×${p.h} ${p.fps} fps, ${p.codec} ${p.profile}, ${p.pix}(${p.color}), video ${p.videoKbps} kb/s, ${p.audio?.codec} ${p.audio?.profile} ${p.audio?.rate} Hz ${p.audio?.layout} ${p.audio?.kbps} kb/s, overall ${p.bitrate} kb/s, ${(p.bytes / 1e6).toFixed(2)} MB`);
    if (f === T.file && aspect === "16x9") check("2 master size", p.bytes <= 45e6, `${(p.bytes / 1e6).toFixed(2)} MB ≤ 45 MB`);
    if (f === T.web) check("2 web size", p.bytes <= 9.4e6, `${(p.bytes / 1e6).toFixed(2)} MB ≤ 9.4 MB`);
    const l = await loudness(f);
    check(`10 loudness ${name}`, Math.abs(l.I + 14) <= 1 && l.TP <= -1.0, `${l.I} LUFS integrated, ${l.TP} dBTP true peak, LRA ${l.LRA} LU`, l);
  }

  // the footage's metas
  const shotDir = path.join(here, "out", "shots", aspect);
  const metas = {};
  for (const [seg, s] of Object.entries(SEGMENTS)) if (s.shot) metas[seg] = JSON.parse(readFileSync(path.join(shotDir, s.shot, "meta.json"), "utf8"));

  // 4: offline and read-only
  const network = Object.entries(metas).flatMap(([seg, m]) => m.network.map((r) => ({ seg, ...r })));
  const servedKinds = {};
  for (const r of network) servedKinds[r.served] = (servedKinds[r.served] ?? 0) + 1;
  const bad = network.filter((r) => !["site", "font-css", "font", "map-tile"].includes(r.served));
  const problems = Object.entries(metas).flatMap(([seg, m]) => m.problems.map((p) => `${seg}: ${p}`));
  check("4 network", !bad.length && !problems.length, `${network.length} requests in ${Object.keys(metas).length} shots, all answered locally: ${JSON.stringify(servedKinds)}; hosts: ${[...new Set(network.map((r) => r.host))].join(", ")}; capture problems: ${problems.length}`, bad);
  const navs = Object.entries(metas).flatMap(([seg, m]) => m.navigations.requested.map((n) => ({ seg, ...n })));
  const mail = navs.filter((n) => /^mailto:/i.test(n.url));
  const mainNavs = navs.filter((n) => n.main);
  const suppressed = Object.entries(metas).flatMap(([seg, m]) => m.suppressed.map((s) => ({ seg, ...s })));
  check("4 no mailto", !mail.length && mainNavs.every((n) => /^http:\/\/localhost:8765\//.test(n.url)),
    `mailto: navigations requested: ${mail.length}; main-frame navigations requested: ${mainNavs.length} (${[...new Set(mainNavs.map((n) => new URL(n.url).pathname))].join(", ") || "none"}), iframe: ${navs.length - mainNavs.length} (the map tile); hand-off timers neutralised: ${JSON.stringify(suppressed)}`);
  const manifest = JSON.parse(readFileSync(path.join(here, "fixtures", "site-manifest.json"), "utf8")).files;
  const now = siteHashes();
  const changed = Object.keys({ ...manifest, ...now }).filter((f) => manifest[f]?.sha256 !== now[f]?.sha256);
  const gitDiff = execFileSync("git", ["diff", "--stat", "--", ...SITE_CODE], { cwd: root, encoding: "utf8" }).trim();
  check("4 site unchanged", !changed.length && gitDiff === "", `${Object.keys(now).length} site files hash-identical to fixtures/site-manifest.json (changed: ${changed.join(", ") || "none"}); git diff --stat on the nine site files: ${gitDiff === "" ? "empty" : gitDiff}`);
  const fx = [...readdirSync(path.join(here, "fixtures")).map((f) => [f, readFileSync(path.join(here, "fixtures", f), "utf8")]), ["assets/font-manifest.json", readFileSync(path.join(ASSETS, "font-manifest.json"), "utf8")]];
  const leaks = fx.filter(([, t]) => /[\w.+-]+@[\w-]+\.[a-z]{2,}|eyJ[\w-]{10,}\.|"(password|token|email|username)"\s*:/i.test(t)).map(([f]) => f);
  check("4 fixtures", !leaks.length, `${fx.length} fixture files; with an email, token or user field: ${leaks.join(", ") || "none"}`);

  // 6: fonts in every capture
  const fontsBad = Object.entries(metas).filter(([, m]) => !m.fonts?.titan || !m.fonts?.fredoka || !m.fonts?.inter).map(([s]) => s);
  const fontWaits = Object.entries(metas).map(([s, m]) => [s, m.marks.fontWaits ?? 0]).filter(([, n]) => n);
  check("6 fonts (captures)", !fontsBad.length, `Titan One, Fredoka and Inter loaded in all ${Object.keys(metas).length} shots (every face loaded before the first still; stills that waited on a late face: ${JSON.stringify(fontWaits)})`);

  // 7: house rules by grep
  const html = readFileSync(path.join(here, "reel.html"), "utf8");
  const forbidden = html.match(/createLinearGradient|createRadialGradient|shadowBlur|filter|roundRect/g) ?? [];
  check("7 grep reel.html", !forbidden.length, `createLinearGradient|createRadialGradient|shadowBlur|filter|roundRect: ${forbidden.length} matches`);

  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/reel.html?aspect=${aspect}`;
  const { browser, pages, info } = await openPages(1, url, T);
  const page = pages[0];
  try {
    check("6 fonts (compositor)", info.fonts.titan && info.fonts.fredoka && info.fonts.inter, `compositor: ${JSON.stringify(info.fonts)}`);
    // 3: determinism of the compositor (the same 6 frames, twice, in a fresh page, the second pass in reverse order)
    const times = [1.9, 9.5, 12.5, 18.0, 33.2, 43.6];
    const dir = path.join(here, "out", "verify", aspect);
    await fs.mkdir(dir, { recursive: true });
    for (const t of times) await frame(page, Math.round(t * FPS), path.join(dir, `a-${t}.jpg`));
    await page.reload();
    await page.waitForFunction(() => window.__ready === true);
    for (const t of [...times].reverse()) await frame(page, Math.round(t * FPS), path.join(dir, `b-${t}.jpg`));
    const same = await Promise.all(times.map(async (t) => (await fs.readFile(path.join(dir, `a-${t}.jpg`))).equals(await fs.readFile(path.join(dir, `b-${t}.jpg`)))));
    check("3 render determinism", same.every(Boolean), `frames at ${times.join(", ")} s rendered twice (fresh page, reverse order): ${same.map((x) => (x ? "identical" : "DIFFERENT")).join(", ")}`);

    // 9: sync, from the metas against the score's own cue list
    await page.evaluate(() => window.renderAudio());
    const score = await page.evaluate(() => window.__score);
    const pressTimes = [];
    for (const [seg, m] of Object.entries(metas)) {
      const from = SEGMENTS[seg].from;
      for (const p of m.presses) pressTimes.push({ seg, reel: Math.round((p.filmedDown + from) * 1e4) / 1e4 });
    }
    const offOf = (p) => Math.min(...score.cues.presses.map((c) => Math.abs(c - p.reel)));
    const worstPress = Math.max(0, ...pressTimes.map(offOf));
    check("9 press ticks", worstPress <= frameS + 1e-6, `${pressTimes.length} presses filmed (${aspect}), each with a tick within ±1 frame: worst offset ${(worstPress * 1000).toFixed(1)} ms (1 frame = ${(frameS * 1000).toFixed(1)} ms)`, pressTimes.map((p) => ({ ...p, off: offOf(p) })));
    // whooshes: the designed gain peak against each transition's rush; the filmed paw view transitions measured from the capture
    const peakOf = (rush) => {
      let best = 0, at = 0;
      for (let i = 1; i < 4000; i++) {
        const r = whooshGain(i / 4000, rush);
        if (r > best) { best = r; at = i / 4000; }
      }
      return at;
    };
    const rushes = [
      ...CUTS.filter((c) => c.kind !== "deal").map((c) => ({ id: c.id, at: c.at, dur: c.dur, rush: TL.rushOf(c), shape: c.kind === "paw" || c.kind === "parade" ? TL.PAW_RUSH : TL.IRIS_RUSH })),
      ...APP_PAWS.map((w, k) => {
        const doc = metas.SAT.docs[k + 1];
        const start = doc.t + SEGMENTS.SAT.from; // the site's transition starts on the release subframe (verified by the capture)
        return { id: `${w.id} (filmed)`, at: w.at, dur: w.dur, rush: start + TL.PAW_RUSH * w.dur, shape: TL.PAW_RUSH };
      }),
    ];
    const whooshRows = rushes.map((r) => {
      const w = score.cues.whooshes.find((x) => Math.abs(x.start - r.at) < 1e-6 && Math.abs(x.dur - r.dur) < 1e-6);
      const peak = w ? w.start + peakOf(w.rush) * w.dur : null;
      return { id: r.id, rush: Math.round(r.rush * 1e4) / 1e4, peak: peak === null ? null : Math.round(peak * 1e4) / 1e4, off: peak === null ? Infinity : Math.abs(peak - r.rush) };
    });
    const worstWhoosh = Math.max(...whooshRows.map((w) => w.off));
    check("9 whoosh peaks", worstWhoosh <= 2 * frameS + 1e-6, `${whooshRows.length} transitions${APP_PAWS.length ? " (incl. the 2 filmed paw view transitions)" : ""}; worst whoosh-peak offset from the rush ${(worstWhoosh * 1000).toFixed(1)} ms (±2 frames = ${(2 * frameS * 1000).toFixed(1)} ms)`, whooshRows);
    // paw pops on the title's toe reveals (each toe's spring pop starts at its time; the pop sounds 40 ms in, as the toe opens)
    const toes = [TL.T.titlePaw + 0.06, ...TL.T.titleToes.map((t) => t + 0.04)];
    const toeOff = Math.max(...toes.map((t) => Math.min(...score.cues.pops.map((p) => Math.abs(p - t)))));
    check("9 paw pops", toeOff <= frameS, `${toes.length} title pad/toe pops, worst offset ${(toeOff * 1000).toFixed(1)} ms`);
    // trot clicks: the parade's prints and the footer runner's bob (300 ms, from its in-view time)
    const c8 = CUTS.find((c) => c.kind === "parade");
    const prints = [...Array(7)].map((_, i) => c8.at + c8.dur * (0.02 + i * 0.062) + 0.03);
    const { inView, start } = TL.T.footerClock;
    const bobs = [];
    for (let v = inView + 0.3; SEGMENTS.F.from + (v - start) < 40.6; v += 0.3) if (SEGMENTS.F.from + (v - start) > 37.5) bobs.push(SEGMENTS.F.from + (v - start));
    const trotOff = Math.max(...[...prints, ...bobs].map((t) => Math.min(...score.cues.trots.map((c) => Math.abs(c - t)))));
    check("9 trot clicks", trotOff <= frameS, `${prints.length} parade prints + ${bobs.length} runner bobs, worst offset ${(trotOff * 1000).toFixed(1)} ms`);
    check("10 score (WAV)", Math.abs(score.lufs + 14) < 0.2, `score.js: ${score.lufs} LUFS, sample peak ${score.samplePeakDb} dBFS (normalisation gain ${score.gainDb} dB)`);

    // 7: drawn pixels are tokens or exact blends of tokens
    const auditTimes = aspect === "16x9" ? [0.3, 0.6, 1.3, 2.0, 5.4, 9.4, 17.9, 18.0, 18.3, 30.1, 33.3, 37.5, 39.1, 42.9, 43.6, 44.5] : [0.3, 1.3, 2.0, 5.0, 9.4, 18.0, 19.5, 24.0, 29.0, 32.0, 37.5, 42.9, 43.6];
    const audits = [];
    for (const t of auditTimes) audits.push(await page.evaluate((x) => window.overlayAudit(x), t));
    const others = audits.reduce((n, a) => n + a.other, 0), total = audits.reduce((n, a) => n + a.token + a.blend + a.other, 0);
    check("7 overlay colours", others / Math.max(1, total) < 1e-4, `${total} opaque drawn pixels sampled at ${auditTimes.length} times: ${audits.reduce((n, a) => n + a.token, 0)} token, ${audits.reduce((n, a) => n + a.blend, 0)} exact blends of 2–3 tokens, ${others} other (${audits.reduce((n, a) => n + a.picture, 0)} photo pixels and ${audits.reduce((n, a) => n + a.fringe, 0)} faint edge pixels set aside)`, audits.filter((a) => a.other).map((a) => ({ T: a.T, other: a.other, samples: a.samples })));
    if (aspect === "9x16") {
      // 9:16 safe zones: every line of drawn type and every tap inside x 64–1016, y 220–1540
      const inside = (b) => b[0] >= 64 && b[2] <= 1016 && b[1] >= 220 && b[3] <= 1540;
      const typeTimes = [0.6, 1.3, 2.3, 5.5, 7.0, 12.0, 16.5, 19.5, 21.0, 23.5, 25.5, 27.5, 29.0, 32.0, 34.0, 38.5, 40.0, 41.6, 42.5, 43.6, 44.4];
      const lines = [];
      for (const t of typeTimes) for (const b of await page.evaluate((x) => window.typeBoxes(x), t)) lines.push({ T: t, ...b });
      const outType = lines.filter((l) => !inside(l.box));
      const taps = await page.evaluate(() => window.pressPoints());
      const outTaps = taps.filter((p) => !(p.x >= 64 && p.x <= 1016 && p.y >= 220 && p.y <= 1540));
      check("8 safe zones (9:16)", !outType.length && !outTaps.length, `${lines.length} drawn lines of type sampled at ${typeTimes.length} times and ${taps.length} filmed taps, all inside x 64–1016, y 220–1540 (outside: ${outType.length} type, ${outTaps.length} taps)`, { outType, outTaps, taps });
    }
    const holes = await page.evaluate(() => window.dealHoles());
    check("7 deal coverage", holes.every((h) => h.holes === 0), `heart-and-paw deal at the swap: ${holes.map((h) => `${h.T}s → ${h.holes} holes`).join(", ")}`);
  } finally {
    await browser.close();
    server.close();
  }

  // 6: ₹ renders in Fredoka (Titan One has no ₹; the site's unicode-range hands it on), checked on the live site
  {
    const fonts = fontCache();
    const b = await chromium.launch({ channel: "chromium", headless: true });
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
    await ctx.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.host === "localhost:8765") return r.continue();
      if (u.host === "fonts.googleapis.com") return r.fulfill({ body: fonts.css, contentType: "text/css" });
      if (u.host === "fonts.gstatic.com") return r.fulfill({ body: readFileSync(path.join(ASSETS, fonts.files[r.request().url()].file)), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } });
      return r.abort();
    });
    const pg = await ctx.newPage();
    await pg.goto("http://localhost:8765/pets.html", { waitUntil: "load" });
    await pg.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => 0))));
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root: doc } = await cdp.send("DOM.getDocument");
    const used = {};
    for (const sel of [".hero-card-meta .price-pill", ".pet-price"]) {
      const target = sel.startsWith(".hero") ? null : sel;
      if (!target) continue;
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc.nodeId, selector: target });
      const { fonts: f } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      used[target] = f.map((x) => `${x.familyName} ×${x.glyphCount}`);
    }
    await pg.goto("http://localhost:8765/index.html", { waitUntil: "load" });
    await pg.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => 0))));
    const { root: doc2 } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc2.nodeId, selector: ".hero-card-meta .price-pill" });
    used[".hero-card-meta .price-pill"] = (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts.map((x) => `${x.familyName} ×${x.glyphCount}`);
    // ₹ alone in each family the site stacks: which face actually draws it
    await pg.evaluate(() => {
      for (const [id, font] of [["r-fredoka", "700 40px Fredoka"], ["r-titan", '400 40px "Titan One", Fredoka']]) {
        const s = document.createElement("span");
        s.id = id;
        s.style.font = font;
        s.textContent = "₹";
        document.body.appendChild(s);
        void s.offsetWidth;
      }
    });
    const { root: doc3 } = await cdp.send("DOM.getDocument", { depth: -1 });
    for (const [id, label] of [["r-fredoka", "₹ in Fredoka alone"], ["r-titan", "₹ in Titan One, Fredoka"]]) {
      const n = await cdp.send("DOM.querySelector", { nodeId: doc3.nodeId, selector: "#" + id });
      used[label] = (await cdp.send("CSS.getPlatformFontsForNode", { nodeId: n.nodeId })).fonts.map((x) => `${x.familyName} ×${x.glyphCount}`);
    }
    await b.close();
    const ok = Object.values(used).every((l) => l.every((x) => /^(Fredoka|Titan One|Inter)/.test(x)));
    check("6 rupee in Fredoka", ok, `fonts the browser used, per element (platform names): ${JSON.stringify(used)}${ok ? "" : " — the ₹ (U+20B9) is not in Titan One nor in Google's Fredoka files, so the browser draws it with the system face; a site change (a ₹-capable face in the stack) would be needed"}`);
  }

  const shotId = value("--determinism-shot");
  if (shotId) {
    const a = JSON.parse(readFileSync(path.join(here, "out", "debug", `${shotId}-meta-run1.json`), "utf8"));
    const b = JSON.parse(readFileSync(path.join(shotDir, shotId, "meta.json"), "utf8"));
    const anchors = (m) => JSON.stringify(m.frames.map((f) => f.a ?? null));
    const pointer = (m) => JSON.stringify(m.frames.map((f) => f.m));
    const parts = (m) => JSON.stringify(m.frames.map((f) => f.p));
    check(`3 capture determinism (${shotId})`, anchors(a) === anchors(b) && pointer(a) === pointer(b) && parts(a) === parts(b),
      `two captures of shot ${shotId}: anchors ${anchors(a) === anchors(b) ? "identical" : "DIFFERENT"} over ${a.frames.length} subframes, pointer path ${pointer(a) === pointer(b) ? "identical" : "DIFFERENT"}, particle counts ${parts(a) === parts(b) ? "identical" : "DIFFERENT"}`);
  }

  await fs.writeFile(path.join(here, "out", `verify-${aspect}.json`), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks pass (${aspect})`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
