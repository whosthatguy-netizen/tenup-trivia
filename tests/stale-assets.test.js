"use strict";

// Regression tests for Dec 27, 2026: on a returning player's phone the Daily Ten still showed the
// stored answer order (Q1 A=Florence, B=Venice, C=Naples, D=Genoa) and B was outlined on load,
// even though production served the PR #18 code and /api/game returned optionOrder. The phone was
// running a cached pre-deploy app.js/styles.css (assets were cacheable for up to a week via
// stale-while-revalidate, and HTML referenced /app.js with no version). These tests exercise the
// browser code path (app.js builds the game from the API payload and renders the answer buttons)
// and make sure every page loads versioned assets that change whenever the file changes.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const LETTERS = ["A", "B", "C", "D"];

// Live /api/game payload for the 2026-12-27 Daily Ten (optionOrder as served by production).
const LIVE_QUESTIONS = [
  ["geo-v2-venice-canals", ["Florence", "Venice", "Naples", "Genoa"], [1, 3, 2, 0], 1],
  ["pop-v2-mario-original-name", ["Jumpman", "Plumber Boy", "Mr. Video", "Red Cap"], [1, 2, 3, 0], 0],
  ["mus-v2-abba-country", ["Norway", "Sweden", "Denmark", "Netherlands"], [3, 0, 1, 2], 1],
  ["sci-v2-higgs-boson", ["Muon", "Higgs boson", "Positron", "Gluon"], [2, 1, 3, 0], 1],
  ["his-v2-ashoka-india", ["Chandragupta Maurya", "Ashoka", "Akbar", "Harsha"], [3, 1, 2, 0], 1],
  ["gen-v2-port-starboard", ["Left side, red light", "Right side, green light", "Left side, green light", "Right side, red light"], [0, 2, 3, 1], 0],
  ["spt-v2-mlb-cy-young-wins", ["354", "417", "511", "602"], [1, 3, 2, 0], 2],
  ["mov-v2-studio-ghibli-name", ["A monsoon rain", "A hot desert wind", "A coastal fog", "A sudden hailstorm"], [0, 2, 1, 3], 1],
  ["food-v2-red-bull-origin", ["Japan", "Thailand", "South Korea", "Vietnam"], [3, 1, 0, 2], 1],
  ["wld-v2-voynich-manuscript", ["Codex Gigas", "Voynich Manuscript", "Rohonc Codex", "Ripley Scroll"], [0, 2, 3, 1], 1],
];

function challenge({ withOrder = true } = {}) {
  return {
    id: "7b1be89b-dd3b-4ee3-9329-0c0044736878",
    date: "2026-12-27",
    questions: LIVE_QUESTIONS.map(([id, options, optionOrder], slot) => ({
      id, slot: slot + 1, options, category: "geography", difficulty: "easy", question: "Question " + (slot + 1),
      ...(withOrder ? { optionOrder } : {}),
    })),
  };
}

function loadApp() {
  const context = vm.createContext({
    document: { querySelector: () => null, querySelectorAll: () => [] },
    window: { location: { origin: "https://www.tenuptrivia.com", pathname: "/", href: "https://www.tenuptrivia.com/" } },
    URL, Intl, Date,
  });
  vm.runInContext(read("app.js").replace(/initialise\(\);\s*$/, ""), context);
  return context;
}

// Renders every question the way the browser does and returns displayed buttons and submitted indexes.
function playThrough(context, dailyChallenge, dailyState) {
  context.__challenge = dailyChallenge;
  context.__state = dailyState;
  const code = [
    "(() => {",
    "  const game = gameFromDaily(__challenge, __state);",
    "  if (!game) return JSON.stringify(null);",
    "  state.activeGames.daily = game;",
    "  currentRoute = 'game';",
    "  activeMode = 'daily';",
    "  const out = [];",
    "  for (let i = 0; i < 10; i += 1) {",
    "    game.index = i;",
    "    const html = renderGame();",
    "    const buttons = [...html.matchAll(/<button class=\"answer-button ([^\"]*)\"[^>]*data-answer=\"(\\d)\"[^>]*><span class=\"answer-letter\">([A-D])<\\/span><span>([^<]*)<\\/span>/g)]",
    "      .map((m) => ({ cls: m[1], letter: m[3], text: m[4] }));",
    "    const submitted = buttons.map((_, displayed) => game.optionOrders[i][displayed]);",
    "    out.push({ buttons, submitted, preMarked: buttons.some((b) => /is-correct|is-wrong|is-muted/.test(b.cls)) });",
    "  }",
    "  return JSON.stringify(out);",
    "})()",
  ].join("\n");
  return JSON.parse(vm.runInContext(code, context));
}

const unescape = (text) => text.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function correctLetters(rendered) {
  return rendered.map((question, index) => {
    const correctText = LIVE_QUESTIONS[index][1][LIVE_QUESTIONS[index][3]];
    const button = question.buttons.find((b) => unescape(b.text) === correctText);
    return button ? button.letter : "?";
  }).join("");
}

const fresh = { id: "11111111-2222-4333-8444-555555555555", status: "in_progress", answers: [], startedAt: "2026-12-27T13:52:00.000Z" };
const resumed = { id: "22222222-2222-4333-8444-555555555555", status: "in_progress", answers: [{ questionId: "geo-v2-venice-canals", answerIndex: 1, correctIndex: 1, isCorrect: true }], startedAt: "2026-12-27T13:52:00.000Z" };

for (const [label, dailyState] of [["fresh start (start-daily response)", fresh], ["resumed in-progress attempt (GET snapshot)", resumed]]) {
  test("Daily Ten renders the server's balanced order: " + label, () => {
    const rendered = playThrough(loadApp(), challenge(), dailyState);
    assert.ok(rendered, "game was built");
    const letters = correctLetters(rendered);
    assert.equal(letters, "ADCBBACCBD", "correct answers must land where the server placed them");
    assert.notEqual(letters, "BABBBACBBB", "stored order (what the stale cached app.js showed) must not be rendered");
    const counts = [0, 1, 2, 3].map((slot) => [...letters].filter((l) => l === LETTERS[slot]).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, "balanced spread " + counts.join("/"));
    rendered.forEach((question, index) => {
      assert.equal(question.buttons.length, 4);
      assert.deepEqual(question.buttons.map((b) => b.letter), LETTERS);
      assert.deepEqual(question.submitted, LIVE_QUESTIONS[index][2]);
    });
    assert.equal(rendered[0].preMarked, dailyState.answers.length > 0, "Q1 must not be pre-marked unless already answered");
  });
}

test("Q1 of Dec 27 shows Venice at A when the server order is applied", () => {
  const rendered = playThrough(loadApp(), challenge(), fresh);
  assert.deepEqual(rendered[0].buttons.map((b) => unescape(b.text)), ["Venice", "Genoa", "Naples", "Florence"]);
});

test("a response without optionOrder falls back to a seeded rotation", () => {
  const rendered = playThrough(loadApp(), challenge({ withOrder: false }), fresh);
  rendered.forEach((question) => assert.deepEqual([...question.submitted].sort(), [0, 1, 2, 3]));
});

test("every page loads versioned CSS/JS whose version matches the file contents", () => {
  const htmlFiles = fs.readdirSync(root).filter((file) => file.endsWith(".html"));
  const hashes = new Map();
  const hashOf = (asset) => {
    if (!hashes.has(asset)) hashes.set(asset, crypto.createHash("sha256").update(fs.readFileSync(path.join(root, asset))).digest("hex").slice(0, 10));
    return hashes.get(asset);
  };
  let refs = 0;
  for (const file of htmlFiles) {
    const html = read(file);
    for (const match of html.matchAll(/(?:src|href)="\/([A-Za-z0-9._-]+\.(?:js|css))(\?[^"]*)?"/g)) {
      refs += 1;
      const [, asset, query] = match;
      assert.ok(query, file + ": /" + asset + " has no version query, so a cached copy can survive a deploy");
      assert.equal(query, "?v=" + hashOf(asset), file + ": /" + asset + query + " is stale; update it to ?v=" + hashOf(asset));
    }
  }
  assert.ok(refs >= 200, "expected asset references on every page, found " + refs);
  assert.match(read("index.html"), /src="\/app\.js\?v=[0-9a-f]{10}" defer/);
});

test("static HTML and assets must be revalidated so new deploys reach returning players", () => {
  const config = JSON.parse(read("vercel.json"));
  const rules = config.headers.map((h) => [h.source, h.headers.find((x) => x.key === "Cache-Control").value]);
  for (const [source, value] of rules) {
    if (source.startsWith("/api")) { assert.equal(value, "no-store"); continue; }
    assert.match(value, /max-age=0/, source);
    assert.match(value, /must-revalidate/, source);
    assert.doesNotMatch(value, /stale-while-revalidate|immutable/, source);
  }
});

test("no answer option looks selected on load on touch devices, even if it is focused", () => {
  const css = read("styles.css");
  assert.match(css, /\.answer-button:focus, \.answer-button:focus-visible \{ outline: none; \}/);
  assert.match(css, /html\.keyboard-nav \.answer-button:focus-visible \{ outline: 3px solid var\(--gold\)/);
  const start = css.indexOf("@media (hover: none), (pointer: coarse)");
  assert.ok(start >= 0, "touch reset media query missing");
  const body = css.slice(start, css.indexOf("}\n}", start) + 3);
  for (const pseudo of [":hover", ":focus", ":active"]) assert.ok(body.includes(pseudo), "touch reset missing " + pseudo);
  assert.match(body, /border-color: rgb\(230 218 255 \/ 18%\)/);

  const source = read("app.js");
  const release = source.slice(source.indexOf("function releaseStaleAnswerFocus()"), source.indexOf("function render(attemptId)"));
  assert.match(release, /if \(!keyboardNavigation\) active\.blur\(\)/);
  assert.doesNotMatch(release, /:focus-visible/, "touch browsers can report :focus-visible after a tap");
  assert.match(source, /function initialise\(\) \{\s*trackInputModality\(\);/);

  const blurred = [];
  const answer = { classList: { contains: (c) => c === "answer-button" }, blur: () => blurred.push("answer"), matches: () => true };
  const listeners = {};
  const classes = new Set();
  const context = vm.createContext({
    document: {
      querySelector: () => null, querySelectorAll: () => [], activeElement: answer,
      documentElement: { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) } },
      addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); },
    },
    window: { location: { origin: "https://www.tenuptrivia.com", pathname: "/", href: "https://www.tenuptrivia.com/" } },
    URL, Intl, Date,
  });
  vm.runInContext(source.replace(/initialise\(\);\s*$/, ""), context);
  vm.runInContext("trackInputModality()", context);
  const fire = (name, event = {}) => (listeners[name] || []).forEach((fn) => fn(event));
  fire("touchstart");
  vm.runInContext("releaseStaleAnswerFocus()", context);
  assert.equal(blurred.length, 1, "focused answer after a tap must be blurred");
  fire("keydown", { key: "Tab" });
  assert.ok(classes.has("keyboard-nav"));
  vm.runInContext("releaseStaleAnswerFocus()", context);
  assert.equal(blurred.length, 1, "keyboard focus is kept");
  fire("pointerdown");
  assert.ok(!classes.has("keyboard-nav"));
});
