#!/usr/bin/env node
/**
 * Caches what the reel needs from outside the repo, once, and records what it films from.
 *
 *   npm run fixtures            # → assets/ (Google Fonts CSS + every woff2 it references)
 *                               #   fixtures/site-manifest.json (hashes of the site files filmed)
 *
 * The site is static and has no API, so the only remote resources it loads are Fredoka and Inter
 * from Google Fonts (fonts.googleapis.com CSS → fonts.gstatic.com woff2) and the contact page's
 * Google Maps embed. This script fetches exactly the stylesheet URL the six pages link and every
 * font file that stylesheet references; nothing else is fetched. At capture time every font request
 * is answered from assets/ (a miss is a hard error) and the map is answered with a flat tile.
 *
 * Read-only by construction: GET only, no cookies, no storage, no user data. The manifest holds
 * file paths, sizes and SHA-256 hashes of the site's own files (images/**, fonts/**, the six pages,
 * the stylesheet and the two scripts), so a later run can prove that no site file changed.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..", "..");
export const ASSETS = path.join(here, "assets");
export const FIXTURES = path.join(here, "fixtures");
export const PAGES = ["index.html", "pets.html", "services.html", "about.html", "testimonials.html", "contact.html"];
export const SITE_CODE = [...PAGES, "index.css", "main.js", "motion.js"];
/** The one stylesheet every page links (checked below against the six pages). */
export const FONT_CSS_URL = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap";
const FONT_CSS_FILE = path.join(ASSETS, "google-fonts.css");
const MANIFEST = path.join(ASSETS, "font-manifest.json");
/** A desktop Chrome UA: Google Fonts serves woff2 with unicode-range subsets to it (the browser that films is Chromium 156). */
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36";

/** Local file for a fonts.gstatic.com URL (flat, stable, keeps the extension). */
export function fontFile(url) {
  const u = new URL(url);
  const base = path.basename(u.pathname).replace(/[^\w.-]/g, "_");
  const hash = createHash("sha1").update(u.origin + u.pathname).digest("hex").slice(0, 10);
  return path.join(ASSETS, `${hash}-${base}`);
}

/** The cached font layer: the stylesheet and the url → file manifest (throws when not cached yet). */
export function fontCache() {
  if (!existsSync(FONT_CSS_FILE) || !existsSync(MANIFEST)) throw new Error("No cached fonts: run `npm run fixtures` first.");
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  return { css: readFileSync(FONT_CSS_FILE), cssUrl: manifest.cssUrl, files: manifest.files };
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (name === ".DS_Store") continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

/** SHA-256 of every site file the reel films (relative path → { bytes, sha256 }). */
export function siteHashes() {
  const files = [...SITE_CODE.map((f) => path.join(ROOT, f)), ...walk(path.join(ROOT, "images")), ...walk(path.join(ROOT, "fonts"))];
  return Object.fromEntries(
    files.map((f) => {
      const buf = readFileSync(f);
      return [path.relative(ROOT, f), { bytes: buf.length, sha256: sha256(buf) }];
    }),
  );
}

async function get(url, accept) {
  const res = await fetch(url, { method: "GET", headers: { "user-agent": UA, accept }, redirect: "follow" });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res;
}

async function main() {
  await fs.mkdir(ASSETS, { recursive: true });
  await fs.mkdir(FIXTURES, { recursive: true });

  // every page links the same stylesheet: the cache answers exactly that URL
  for (const page of PAGES) {
    const html = readFileSync(path.join(ROOT, page), "utf8");
    const links = [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    if (links.length !== 1 || links[0] !== FONT_CSS_URL) throw new Error(`${page} links ${JSON.stringify(links)}, expected only ${FONT_CSS_URL}`);
  }

  console.log(`caching ${FONT_CSS_URL}`);
  const css = await (await get(FONT_CSS_URL, "text/css,*/*;q=0.1")).text();
  const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
  if (!urls.length) throw new Error("the font stylesheet references no fonts.gstatic.com files");
  const files = {};
  let fetched = 0;
  for (const url of urls) {
    const file = fontFile(url);
    if (!existsSync(file)) {
      const res = await get(url, "*/*");
      const type = res.headers.get("content-type") ?? "";
      if (!/font|woff|octet-stream/.test(type)) throw new Error(`${url} is ${type}, not a font`);
      await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
      fetched++;
    }
    files[url] = { file: path.basename(file), bytes: statSync(file).size, sha256: sha256(readFileSync(file)) };
  }
  await fs.writeFile(FONT_CSS_FILE, css);
  const families = [...new Set([...css.matchAll(/font-family:\s*'([^']+)'/g)].map((m) => m[1]))];
  await fs.writeFile(MANIFEST, JSON.stringify({ cachedAt: new Date().toISOString(), cssUrl: FONT_CSS_URL, cssSha256: sha256(Buffer.from(css)), families, files }, null, 2) + "\n");
  console.log(`  assets/: google-fonts.css (${families.join(", ")}) + ${urls.length} font files (${fetched} downloaded, ${urls.length - fetched} already cached)`);

  const site = siteHashes();
  const manifest = {
    recordedAt: new Date().toISOString(),
    note: "SHA-256 of the site files the reel films. The reel reads them through http://localhost:8765 and never writes to them.",
    files: site,
  };
  // nothing in here may look like a credential or a person
  const text = JSON.stringify(manifest);
  if (/[\w.+-]+@[\w-]+\.[\w.]+|eyJ[\w-]{10,}\.|"(password|token|email|username)"\s*:/i.test(text)) throw new Error("the site manifest would contain an email, token or user field");
  await fs.writeFile(path.join(FIXTURES, "site-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`  fixtures/site-manifest.json: ${Object.keys(site).length} site files hashed`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  });
}
