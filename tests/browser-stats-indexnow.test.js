"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const indexnow = require("../scripts/indexnow.js");
const root = path.join(__dirname, "..");

function load(storage) {
  const localStorage = storage || (() => {
    const data = new Map();
    return {
      getItem: k => data.has(k) ? data.get(k) : null,
      setItem: (k, v) => data.set(k, String(v)),
    };
  })();
  const context = vm.createContext({
    document: { querySelector: () => null, querySelectorAll: () => [] },
    window: { location: { origin: "https://www.tenuptrivia.com", pathname: "/" }, localStorage },
    URL, Intl, Date,
  });
  vm.runInContext(fs.readFileSync(path.join(root, "app.js"), "utf8").replace(/initialise\(\);\s*$/, ""), context);
  vm.runInContext('todayKey = () => "2026-12-28";', context);
  return { context, localStorage };
}
const daily = (date, score) => ({ id: "id-" + date, mode: "daily", date, score, durationSeconds: 30 });

test("daily results save streaks and average scores without double-counting reloads", () => {
  const { context: c, localStorage: ls } = load();
  for (const [date, score] of [["2026-12-20", 10], ["2026-12-21", 8], ["2026-12-22", 6], ["2026-12-27", 7], ["2026-12-28", 9]]) {
    c.browserStatsMarkup(daily(date, score));
  }
  const html = c.renderResults(daily("2026-12-28", 9));
  const saved = JSON.parse(ls.getItem("tenup.dailyStats.v1"));
  assert.equal(saved.currentStreak, 2);
  assert.equal(saved.bestStreak, 3);
  assert.equal(saved.gamesPlayed, 5);
  assert.equal(saved.averageScore, 8);
  for (const label of ["Current streak", "Best streak", "Games played", "Average score", "Play next"]) assert.ok(html.includes(label), label);
  for (const href of ["/world-war-2-trivia-quiz", "/tv-trivia-quiz", "/space-trivia-quiz", "/archive"]) assert.ok(html.includes('href="' + href + '"'));
  assert.match(html, /data-action="share-results"/);
  assert.match(html, /data-action="copy-results"/);
});

test("practice results do not change browser stats and stale streaks expire", () => {
  const { context: c, localStorage: ls } = load();
  assert.equal(c.browserStatsMarkup({ mode: "practice", date: "2026-12-28", score: 10 }), "");
  assert.equal(ls.getItem("tenup.dailyStats.v1"), null);
  const summary = c.summarizeBrowserGames({ "2026-10-31": 4, "2026-11-01": 6, "2026-11-02": 8 }, "2026-11-04");
  assert.equal(summary.currentStreak, 0);
  assert.equal(summary.bestStreak, 3);
  assert.equal(c.summarizeBrowserGames({ "2026-11-02": 8 }, "2026-11-03").currentStreak, 1);
});

test("browser stats recover from corrupt data and work when storage is blocked", () => {
  const { context: c } = load({ getItem: () => "{bad", setItem: () => {} });
  assert.equal(c.browserDailyStats(daily("2026-12-28", 5)).gamesPlayed, 1);
  const blocked = load({ getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
  const html = blocked.context.renderResults(daily("2026-12-28", 5));
  assert.match(html, /could not save/);
});

test("browser stats include previous daily games from the existing player profile", () => {
  const { context: c } = load();
  c.oldGame = daily("2026-12-27", 4);
  vm.runInContext("state.attempts = [oldGame];", c);
  const stats = c.browserDailyStats(daily("2026-12-28", 8));
  assert.equal(stats.gamesPlayed, 2);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.averageScore, 6);
});

test("IndexNow defaults to a dry run and only submits with an explicit flag", async () => {
  const calls = [];
  const key = indexnow.findKey();
  const fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/" + key + ".txt")) return new Response(key + "\n", { status: 200 });
    return new Response("", { status: 200 });
  };
  const dry = await indexnow.run([], { fetch, log() {} });
  assert.equal(dry.submitted, false);
  assert.ok(dry.urls.includes("https://www.tenuptrivia.com/trivia-night"));
  assert.equal(calls.length, 0);
  const sent = await indexnow.run(["--submit", "/trivia-night"], { fetch, log() {} });
  assert.equal(sent.submitted, true);
  assert.equal(calls.length, 2);
  const body = JSON.parse(calls[1].options.body);
  assert.equal(calls[1].url, "https://api.indexnow.org/indexnow");
  assert.equal(body.host, "www.tenuptrivia.com");
  assert.deepEqual(body.urlList, ["https://www.tenuptrivia.com/trivia-night"]);
  await assert.rejects(indexnow.run(["--submit", "https://example.com/"], { fetch, log() {} }));
  await assert.rejects(indexnow.run(["--submit", "/404"], { fetch, log() {} }));
  await assert.rejects(indexnow.run(["--submit"], { fetch, log() {} }));
});
