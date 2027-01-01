"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { balancedOptionOrders, balancedTargets, hasLongRun } = require("../api/_lib/option-order");

const root = path.join(__dirname, "..");
const expectedLengths = require('./fixtures/quiz-lengths.json');
const LETTERS = ["A", "B", "C", "D"];

function counts(values) {
  return [0, 1, 2, 3].map((slot) => values.filter((value) => value === slot).length);
}

function assertBalanced(positions, label) {
  const tally = counts(positions);
  assert.ok(Math.max(...tally) - Math.min(...tally) <= 1, `${label}: correct-answer positions are lopsided (${LETTERS.map((l, i) => l + ":" + tally[i]).join(" ")})`);
  assert.ok(!hasLongRun(positions), `${label}: correct answer stays in the same slot 3+ times in a row (${positions.map((p) => LETTERS[p]).join("")})`);
}

function libraryQuizzes() {
  return fs.readdirSync(root).filter((file) => file.endsWith(".html")).sort().flatMap((file) => {
    const html = fs.readFileSync(path.join(root, file), "utf8");
    if (!html.includes("data-correct=")) return [];
    const questions = [...html.matchAll(/<section class="library-question" data-question data-correct="(\d)">[\s\S]*?<div class="library-options">([\s\S]*?)<\/div>/g)].map((match) => ({
      correct: match[1],
      choices: [...match[2].matchAll(/data-choice="(\d)"/g)].map((choice) => choice[1]),
    }));
    return [{ file, questions }];
  });
}

test("every bonus quiz in the repo stores a balanced correct-answer spread", () => {
  const quizzes = libraryQuizzes();
  assert.equal(quizzes.length, 71);
  for (const quiz of quizzes) {
    assert.equal(quiz.questions.length, expectedLengths[quiz.file] || 10, quiz.file);
    const positions = quiz.questions.map((question) => {
      assert.equal(question.choices.length, 4, quiz.file);
      const position = question.choices.indexOf(question.correct);
      assert.ok(position >= 0, `${quiz.file}: correct choice missing`);
      return position;
    });
    assertBalanced(positions, quiz.file);
  }
});

// Minimal DOM stand-in for quiz-library.js so the rendered order can be checked in node.
function renderLibrary(file) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const sections = [...html.matchAll(/<section class="library-question" data-question data-correct="(\d)">\s*<h2>([\s\S]*?)<\/h2>\s*<div class="library-options">([\s\S]*?)<\/div>/g)];
  const questions = sections.map((match) => {
    const buttons = [...match[3].matchAll(/<button type="button" data-choice="(\d)">/g)].map((button) => ({ dataset: { choice: button[1] } }));
    const box = { buttons, querySelectorAll: () => box.buttons, append: (button) => { box.buttons = box.buttons.filter((b) => b !== button).concat([button]); } };
    return {
      dataset: { correct: match[1] }, after() {},
      box,
      querySelector: (selector) => (selector === ".library-options" ? box : selector === "h2" ? { textContent: match[2] } : null),
    };
  });
  let loaded;
  const document = {
    addEventListener: (name, fn) => { if (name === "DOMContentLoaded") loaded = fn; },
    querySelectorAll: (selector) => (selector === "[data-question]" ? questions : []),
    querySelector: (selector) => (selector === "[data-quiz-score]" ? { textContent: "" } : null),
    createElement: () => ({ setAttribute() {}, append() {}, after() {}, addEventListener() {}, classList: {}, style: {} }), createTextNode: () => ({}),
  };
  const context = vm.createContext({ document, location: { pathname: "/" + file.replace(/\.html$/, "") } });
  vm.runInContext(fs.readFileSync(path.join(root, "quiz-library.js"), "utf8"), context);
  loaded();
  return questions.map((question) => question.box.buttons.findIndex((button) => button.dataset.choice === question.dataset.correct));
}

test("bonus quizzes render the correct answer in a balanced spread", () => {
  for (const quiz of libraryQuizzes()) {
    const positions = renderLibrary(quiz.file);
    assert.equal(positions.length, expectedLengths[quiz.file] || 10, quiz.file);
    assert.ok(positions.every((position) => position >= 0), quiz.file);
    assertBalanced(positions, quiz.file + " rendered");
    assert.deepEqual(renderLibrary(quiz.file), positions, quiz.file + " rendered order must be deterministic");
  }
});

function quiz(correctIndexes, prefix) {
  const questions = correctIndexes.map((_, index) => ({ id: `${prefix}-${index}` }));
  const correct = new Map(correctIndexes.map((value, index) => [`${prefix}-${index}`, value]));
  return { questions, correct };
}

test("daily order spreads the correct answer even when every stored answer is B", () => {
  for (let day = 1; day <= 28; day += 1) {
    const date = `2027-02-${String(day).padStart(2, "0")}`;
    const { questions, correct } = quiz(Array(10).fill(1), "q" + day);
    const orders = balancedOptionOrders(questions, correct, `daily:${date}`);
    const positions = orders.map((order, index) => order.indexOf(correct.get(questions[index].id)));
    assertBalanced(positions, date);
    for (const order of orders) assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
    assert.deepEqual(balancedOptionOrders(questions, correct, `daily:${date}`), orders, "same seed, same order");
  }
});

test("daily order is balanced for mixed stored positions and across many quizzes", () => {
  const totals = [0, 0, 0, 0];
  for (let i = 0; i < 400; i += 1) {
    const stored = Array.from({ length: 10 }, (_, k) => ((i + k) % 3 === 0 ? 1 : (i * 7 + k * 3) % 4));
    const { questions, correct } = quiz(stored, "m" + i);
    const orders = balancedOptionOrders(questions, correct, `daily:seed-${i}`);
    const positions = orders.map((order, index) => order.indexOf(stored[index]));
    assertBalanced(positions, "mixed " + i);
    positions.forEach((position) => { totals[position] += 1; });
  }
  assert.ok(Math.max(...totals) - Math.min(...totals) <= 40, "overall spread " + totals.join("/"));
  assert.equal(balancedOptionOrders([{ id: "x" }], new Map(), "s"), null, "unknown correct index falls back");
  assert.deepEqual(counts(balancedTargets(10, "abc")).sort(), [2, 2, 3, 3]);
});

test("client uses the server order and maps displayed choices back to stored indexes", () => {
  const source = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const context = vm.createContext({ document: { querySelector: () => null }, window: { location: { origin: "https://tenup.example", pathname: "/", href: "https://tenup.example/" } }, URL, Intl, Date });
  vm.runInContext(source.replace(/initialise\(\);\s*$/, ""), context);
  const questions = Array.from({ length: 10 }, (_, i) => ({ id: "d" + i, options: ["a", "b", "c", "d"], optionOrder: [3, 1, 0, 2] }));
  const orders = vm.runInContext(`optionOrdersFor(${JSON.stringify(questions)}, "seed")`, context);
  assert.deepEqual(JSON.parse(JSON.stringify(orders)), questions.map((q) => q.optionOrder));
  const fallback = vm.runInContext(`optionOrdersFor(${JSON.stringify(questions.map(({ optionOrder, ...q }) => q))}, "daily:2026-12-27")`, context);
  for (const order of fallback) assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
  assert.match(source, /const choiceIndex = game\.optionOrders\?\.\[game\.index\]\?\.\[choice\] \?\? choice;/);
  assert.doesNotMatch(source, /optionOrders: identityOptionOrders/);
});

test("server attaches option orders without exposing the correct answer", () => {
  const api = fs.readFileSync(path.join(root, "api/game.js"), "utf8");
  assert.match(api, /optionOrder: orders\[index\]/);
  assert.doesNotMatch(api, /correctIndex:/);
  assert.match(api, /snapshotWithOptionOrders/);
});

test("answer hover styling only applies on devices with a real pointer", () => {
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const hoverRules = [...css.matchAll(/([^{}]*\.answer-button[^{}]*:hover[^{}]*)\{/g)].map((match) => match[1].trim());
  assert.ok(hoverRules.length >= 1);
  for (const rule of hoverRules) {
    const at = css.indexOf(rule);
    const before = css.slice(0, at);
    const openMedia = before.lastIndexOf("@media");
    const segment = openMedia >= 0 ? before.slice(openMedia) : "";
    const inside = openMedia >= 0 && (segment.split("{").length - 1) > (segment.split("}").length - 1);
    const media = segment.slice(0, segment.indexOf("{"));
    // Allowed: hover styling gated to real pointers, or the touch reset that cancels sticky hover.
    const touchReset = /hover:\s*none/.test(media) && /:not\(\.is-correct\)/.test(rule);
    assert.ok(inside && (/hover:\s*hover/.test(media) || touchReset), `hover rule not gated by (hover: hover): ${rule}`);
  }
  const libraryHover = css.indexOf(".library-options button:hover");
  if (libraryHover >= 0) {
    const before = css.slice(0, libraryHover);
    assert.match(before.slice(before.lastIndexOf("@media")), /hover:\s*hover/);
  }
});

test("question markup never autofocuses or pre-marks an answer option", () => {
  const source = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const game = source.slice(source.indexOf("function renderGame()"), source.indexOf("function formatDuration"));
  assert.doesNotMatch(game, /autofocus/i);
  assert.match(game, /if \(locked && optionIndex === question\.answer\) stateClass = "is-correct"/);
  assert.match(source, /function releaseStaleAnswerFocus\(\)/);
  assert.match(source, /releaseStaleAnswerFocus\(\);/);
  for (const file of fs.readdirSync(root).filter((name) => name.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(html, /data-choice="\d"[^>]*autofocus/i, file);
    assert.doesNotMatch(html, /library-correct|library-wrong/, file + " ships a pre-marked option");
  }
  const library = fs.readFileSync(path.join(root, "quiz-library.js"), "utf8");
  const startup = library.slice(0, library.indexOf("retry.addEventListener"));
  assert.doesNotMatch(startup.replace(/\/\/.*$/gm, ""), /\.focus\(/, "library must not focus an option on load");
});
