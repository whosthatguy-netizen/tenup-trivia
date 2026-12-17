const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const appSource = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");

function makeContext() {
  const ctx = vm.createContext({
    document: { querySelector: () => null },
    window: { location: { origin: "https://www.tenuptrivia.com", pathname: "/" } },
    URL,
    Intl,
    Date,
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  vm.runInContext(appSource.replace(/initialise\(\);\s*$/, ""), ctx);
  return ctx;
}

test("normalizeQuestion preserves safe imageUrl/imageAlt and strips unsafe URLs", () => {
  const ctx = makeContext();
  const [localQ, httpsQ, badJsQ, badTravQ] = vm.runInContext(`[
    normalizeQuestion({ id: "q1", category: "geography", difficulty: "easy", question: "Test?", options: ["A","B","C","D"], imageUrl: "/images/q/q-01.webp", imageAlt: "Tower photograph" }),
    normalizeQuestion({ id: "q2", category: "science", difficulty: "medium", question: "Test?", options: ["A","B","C","D"], image_url: "https://www.tenuptrivia.com/images/q/q-13.webp", image_alt: "Ringed planet" }),
    normalizeQuestion({ id: "q3", category: "general", difficulty: "easy", question: "Test?", options: ["A","B","C","D"], imageUrl: "javascript:alert(1)", imageAlt: "Bad" }),
    normalizeQuestion({ id: "q4", category: "general", difficulty: "easy", question: "Test?", options: ["A","B","C","D"], imageUrl: "/images/q/../secret.png", imageAlt: "Bad" })
  ]`, ctx);

  assert.equal(localQ.imageUrl, "/images/q/q-01.webp");
  assert.equal(localQ.imageAlt, "Tower photograph");
  assert.equal(httpsQ.imageUrl, "https://www.tenuptrivia.com/images/q/q-13.webp");
  assert.equal(httpsQ.imageAlt, "Ringed planet");
  assert.equal(badJsQ.imageUrl, "");
  assert.equal(badTravQ.imageUrl, "");
});

test("questionImageMarkup renders responsive figure with fallback when imageUrl is present and omits when absent", () => {
  const ctx = makeContext();
  const [withImg, reviewImg, withoutImg] = vm.runInContext(`[
    questionImageMarkup({ imageUrl: "/images/q/q-01.webp", imageAlt: "Landmark silhouette" }, "game"),
    questionImageMarkup({ imageUrl: "/images/q/q-01.webp", imageAlt: "Landmark silhouette" }, "review"),
    questionImageMarkup({ imageUrl: "", imageAlt: "" }, "game")
  ]`, ctx);

  assert.match(withImg, /<figure class="question-media">/);
  assert.match(withImg, /src="\/images\/q\/q-01\.webp"/);
  assert.match(withImg, /alt="Landmark silhouette"/);
  assert.match(withImg, /loading="eager"/);
  assert.match(withImg, /onerror="this\.closest\('figure'\)\.hidden=true"/);
  assert.match(reviewImg, /question-media-review/);
  assert.match(reviewImg, /loading="lazy"/);
  assert.equal(withoutImg, "");
});

test("local picture question assets in images/q are valid non-empty WebP files", () => {
  const dir = path.join(ROOT, "images", "q");
  assert.ok(fs.existsSync(dir), "images/q directory should exist");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".webp")).sort();
  assert.ok(files.length >= 20, `expected at least 20 WebP assets, got ${files.length}`);
  for (const file of files) {
    const buf = fs.readFileSync(path.join(dir, file));
    assert.ok(buf.length > 500, `${file} should not be empty`);
    assert.equal(buf.subarray(0, 4).toString("ascii"), "RIFF", `${file} must have RIFF header`);
    assert.equal(buf.subarray(8, 12).toString("ascii"), "WEBP", `${file} must have WEBP header`);
  }
});
