/**
 * Renders the README's preview media from the running site and the finished reel:
 *
 *   ../../docs/preview/<shot>.jpg   1600×1000 stills of each page, filmed in real time (not under the virtual clock)
 *   ../../docs/preview/mobile.jpg   three phone screens on the hero yellow
 *   ../../docs/reel/pet-pals-reel.gif   the whole 45-second reel as a silent, looping GIF (720 px, 10 fps)
 *
 * Usage: serve the site on :8765, then `npm run preview` (all), `npm run preview -- home pets` (some stills),
 * `npm run preview -- --gif` (only the GIF, from docs/reel/pet-pals-reel.mp4; run `npm run render` first).
 * The network layer is the reel's own (capture.mjs installData): the site, the cached fonts and a flat map tile.
 */
import path from "node:path";
import { mkdirSync, rmSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ffmpegPath from "ffmpeg-static";
import { BASE, launch, installData, run } from "./capture.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..", "..");
const PREVIEW = path.join(ROOT, "docs", "preview");
const REEL = path.join(ROOT, "docs", "reel");
const TMP = path.join(here, "out", "preview");

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const STILL = { width: 1600, height: 1000 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Scrolls the whole page in steps so every scroll reveal fires, then jumps to `y` (a number, a selector's top, or "bottom"). */
async function settleAt(page, y, offset = 0) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6);
    for (let at = 0; at < document.documentElement.scrollHeight; at += step) {
      window.scrollTo({ top: at, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await page.evaluate(([to, off]) => {
    const top =
      typeof to === "number" ? to
      : to === "bottom" ? document.documentElement.scrollHeight
      : document.querySelector(to).getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: Math.max(0, top + off), behavior: "instant" });
  }, [y, offset]);
  await sleep(1600);
}

/** Opens a page and waits for the fonts and the entrance choreography. */
async function open(page, file) {
  await page.goto(`${BASE}/${file}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await sleep(2600);
}

/** The stills: a context per shot, so favourites and storage start empty every time. */
const SHOTS = {
  home: {
    device: DESKTOP,
    async setup(page) {
      await page.mouse.move(1180, 760);
      await open(page, "index.html");
    },
  },
  featured: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "index.html");
      await settleAt(page, "#featured", -80);
      await page.mouse.move(980, 520);
      await sleep(900);
    },
  },
  pets: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "pets.html#cats");
      await settleAt(page, ".pets-section", -60);
      await page.click('.fav-btn[data-fav="Siamese"]');
      await page.mouse.move(1300, 860);
      await sleep(1800);
    },
  },
  empty: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "pets.html");
      await settleAt(page, ".pets-section", -60);
      await page.fill("#pet-search", "zzz");
      await page.mouse.move(1300, 860);
      await sleep(1800);
    },
  },
  services: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "services.html");
      await settleAt(page, 0);
    },
  },
  about: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "about.html");
      await settleAt(page, ".about-team", -40);
    },
  },
  testimonials: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "testimonials.html");
      await settleAt(page, "main .section:not(.cta-section)", -90);
    },
  },
  contact: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "contact.html");
      await settleAt(page, ".contact-section", -70);
      await page.click("#name");
      await page.keyboard.type("Ava Paw", { delay: 40 });
      await sleep(1200);
    },
  },
  footer: {
    device: DESKTOP,
    async setup(page) {
      await open(page, "index.html");
      await settleAt(page, "bottom");
      await sleep(1600);
    },
  },
};

/** Phone screens for the mobile composite. */
const PHONES = {
  "phone-home": async (page) => open(page, "index.html"),
  "phone-pets": async (page) => {
    await open(page, "pets.html#bunnies");
    await settleAt(page, ".pets-section", -96);
  },
  "phone-contact": async (page) => {
    await open(page, "contact.html");
    await settleAt(page, ".contact-section", -150);
  },
};

async function shoot(browser, id, device, setup) {
  const context = await browser.newContext({ ...device, colorScheme: "light", reducedMotion: "no-preference" });
  const { failures } = await installData(context);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await setup(page);
  const png = path.join(TMP, `${id}.png`);
  await page.screenshot({ path: png });
  await context.close();
  if (failures.length) throw new Error(`${id}: ${failures.join("; ")}`);
  if (errors.length) throw new Error(`${id}: page errors: ${errors.join("; ")}`);
  return png;
}

async function toJpg(png, jpg, { width, height }) {
  await run(ffmpegPath, ["-v", "error", "-y", "-i", png, "-vf", `scale=${width}:${height}:flags=lanczos`, "-q:v", "3", jpg]);
}

/** Three phones on the hero yellow, drawn in the site's own tactile style (3 px brand-blue border, hard shadow). */
async function mobileComposite(browser, pngs) {
  const src = pngs.map((p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;width:${STILL.width}px;height:${STILL.height}px;background:#FBCB5B;overflow:hidden}
    body{display:flex;align-items:center;justify-content:center;gap:72px}
    figure{margin:0;width:390px;height:844px;border:3px solid #2D4D8A;border-radius:44px;overflow:hidden;
      box-shadow:8px 8px 0 #2D4D8A;background:#FFFDF5;transform:scale(1.04)}
    figure:nth-child(2){transform:translateY(-14px) scale(1.04)}
    img{display:block;width:100%;height:100%}
  </style></head><body>${src.map((s) => `<figure><img src="${s}" alt=""></figure>`).join("")}</body></html>`;
  const context = await browser.newContext({ viewport: STILL, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: "load" });
  const png = path.join(TMP, "mobile.png");
  await page.screenshot({ path: png });
  await context.close();
  return png;
}

/** The reel as a GIF: one palette for the whole reel (128 colours, built from what moves), no dither, 720 px at 10 fps. */
async function gif() {
  const src = path.join(REEL, "pet-pals-reel.mp4");
  const out = path.join(REEL, "pet-pals-reel.gif");
  const vf = "fps=10,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  await run(ffmpegPath, ["-v", "error", "-y", "-i", src, "-vf", vf, "-loop", "0", out]);
  console.log(`gif  ${path.relative(ROOT, out)}`);
}

async function main() {
  const argv = process.argv.slice(2);
  const onlyGif = argv.includes("--gif");
  const ids = argv.filter((a) => !a.startsWith("--"));
  for (const id of ids) if (!SHOTS[id] && id !== "mobile") throw new Error(`unknown still ${id}; choose from ${[...Object.keys(SHOTS), "mobile"].join(", ")}`);
  const want = (id) => !onlyGif && (!ids.length || ids.includes(id));

  if (!onlyGif) {
    rmSync(TMP, { recursive: true, force: true });
    mkdirSync(TMP, { recursive: true });
    mkdirSync(PREVIEW, { recursive: true });
    const browser = await launch();
    try {
      for (const [id, shot] of Object.entries(SHOTS)) {
        if (!want(id)) continue;
        const png = await shoot(browser, id, shot.device, shot.setup);
        await toJpg(png, path.join(PREVIEW, `${id}.jpg`), STILL);
        console.log(`still docs/preview/${id}.jpg`);
      }
      if (want("mobile")) {
        const pngs = [];
        for (const [id, setup] of Object.entries(PHONES)) pngs.push(await shoot(browser, id, PHONE, setup));
        await toJpg(await mobileComposite(browser, pngs), path.join(PREVIEW, "mobile.jpg"), STILL);
        console.log("still docs/preview/mobile.jpg");
      }
    } finally {
      await browser.close();
    }
  }
  if (onlyGif || !ids.length) await gif();
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
