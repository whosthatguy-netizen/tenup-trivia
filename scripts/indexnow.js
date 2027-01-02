"use strict";

// Preview: node scripts/indexnow.js
// Submit specific pages after deployment: node scripts/indexnow.js --submit /trivia-night /trivia
// Submit every page: node scripts/indexnow.js --all --submit
// Include archived daily games: node scripts/indexnow.js --all --include-archive --submit
// Without --submit, this script never contacts IndexNow.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const SITE = "https://www.tenuptrivia.com";
const ENDPOINT = "https://api.indexnow.org/indexnow";

function locations(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim().replace(/&amp;/g, "&"));
}

function findKey(root = ROOT) {
  const keys = fs.readdirSync(root).filter(f => /^[0-9a-f]{32}\.txt$/.test(f));
  if (keys.length !== 1) throw new Error("Expected exactly one 32-character IndexNow key file in the repository root.");
  const key = keys[0].slice(0, -4);
  if (fs.readFileSync(path.join(root, keys[0]), "utf8").trim() !== key) {
    throw new Error("IndexNow key file contents do not match its filename.");
  }
  return key;
}

function normalizeUrl(value) {
  const url = new URL(value, SITE + "/");
  if (url.origin !== SITE || url.username || url.password) {
    throw new Error("Only " + SITE + " URLs can be submitted: " + value);
  }
  url.hash = "";
  if (url.search) throw new Error("Submit canonical URLs without query strings: " + value);
  if (url.pathname.startsWith("/api/")) throw new Error("Cannot submit an API URL: " + value);
  return url.href;
}

async function run(args, options = {}) {
  const root = options.root || ROOT;
  const fetcher = options.fetch || globalThis.fetch;
  const log = options.log || console.log;
  let submit = false, all = false, includeArchive = false;
  const specified = [];
  for (const arg of args) {
    if (arg === "--submit") submit = true;
    else if (arg === "--all") all = true;
    else if (arg === "--include-archive") includeArchive = true;
    else if (arg === "--dry-run") continue;
    else if (arg.startsWith("--")) throw new Error("Unknown option: " + arg);
    else specified.push(normalizeUrl(arg));
  }
  if (args.includes("--dry-run") && submit) throw new Error("Use either --dry-run or --submit, not both.");
  if (submit && !all && !specified.length && !includeArchive) {
    throw new Error("Choose the URLs to submit, or use --all.");
  }

  const key = findKey(root);
  const sitemap = fs.readFileSync(path.join(root, "pages-sitemap.xml"), "utf8");
  const known = new Set(locations(sitemap).map(normalizeUrl));
  const urls = new Set(specified);
  if (all || (!specified.length && !includeArchive)) {
    for (const u of known) urls.add(u);
  }

  if (includeArchive) {
    if (!submit && !options.fetch) {
      log("Archive URLs will be read from " + SITE + "/archive-sitemap.xml when submitting.");
    } else {
      const response = await fetcher(SITE + "/archive-sitemap.xml");
      if (!response.ok) throw new Error("Could not read archive sitemap: HTTP " + response.status);
      for (const u of locations(await response.text())) {
        const normalized = normalizeUrl(u);
        urls.add(normalized);
        known.add(normalized);
      }
    }
  }

  for (const u of urls) {
    const p = new URL(u).pathname;
    if (!known.has(u) && !/^\/archive(?:\/\d{4}-\d{2}-\d{2})?$/.test(p)) {
      throw new Error("URL is not an indexable page in the sitemap or archive: " + u);
    }
  }
  const list = [...urls];
  if (!list.length) throw new Error("No URLs selected.");

  const keyLocation = SITE + "/" + key + ".txt";
  if (!submit) {
    log("Dry run: nothing was sent.");
    log(JSON.stringify({ endpoint: ENDPOINT, host: new URL(SITE).host, keyLocation, count: list.length, urlList: list }, null, 2));
    return { submitted: false, urls: list };
  }

  // Confirm the deployed key file is public before notifying IndexNow.
  const keyResponse = await fetcher(keyLocation, { redirect: "error" });
  if (!keyResponse.ok || (await keyResponse.text()).trim() !== key) {
    throw new Error("The deployed IndexNow key file could not be verified. Deploy the key before submitting.");
  }

  for (let i = 0; i < list.length; i += 10000) {
    const batch = list.slice(i, i + 10000);
    const response = await fetcher(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation, urlList: batch })
    });
    if (response.status !== 200 && response.status !== 202) {
      throw new Error("IndexNow rejected the submission: HTTP " + response.status);
    }
    log("IndexNow accepted " + batch.length + " URLs (HTTP " + response.status + ").");
  }
  return { submitted: true, urls: list };
}

module.exports = { run, findKey, normalizeUrl };
if (require.main === module) {
  run(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
