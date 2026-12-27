"use strict";

// Builds a display order for each question's options so the correct answer is spread evenly
// across A/B/C/D within a quiz. Stored questions put the correct answer in slot B far too often
// (all 10 questions of the 2026-12-26 Daily Ten), and the correct index is deliberately hidden
// from the browser until a question is answered, so the balanced order is computed here on the
// server. Only the resulting permutation is sent; the correct index is never included.
// optionOrder[displayedPosition] = stored option index.

function hashSeed(text) {
  let hash = 2166136261;
  const value = String(text);
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(items, random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hasLongRun(values, limit = 3) {
  let run = 1;
  for (let i = 1; i < values.length; i += 1) {
    run = values[i] === values[i - 1] ? run + 1 : 1;
    if (run >= limit) return true;
  }
  return false;
}

// Balanced target slots (each slot used floor(n/4) or ceil(n/4) times), seeded and without
// the same slot three times in a row.
function balancedTargets(length, seedText) {
  const offset = hashSeed(seedText + ":offset") % 4;
  const base = Array.from({ length }, (_, index) => (index + offset) % 4);
  const random = seededRandom(hashSeed(seedText));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = seededShuffle(base, random);
    if (!hasLongRun(candidate)) return candidate;
  }
  return base;
}

function orderForQuestion(correctIndex, target, seedText) {
  const others = seededShuffle([0, 1, 2, 3].filter((index) => index !== correctIndex), seededRandom(hashSeed(seedText)));
  const order = [];
  let next = 0;
  for (let slot = 0; slot < 4; slot += 1) order.push(slot === target ? correctIndex : others[next++]);
  return order;
}

// questions: [{ id }], correctById: Map or object of id -> stored correct index.
// Returns an array of orders, or null if any correct index is unknown.
function balancedOptionOrders(questions, correctById, seedText) {
  if (!Array.isArray(questions) || !questions.length) return null;
  const lookup = (id) => (correctById instanceof Map ? correctById.get(id) : correctById?.[id]);
  const correct = questions.map((question) => Number(lookup(question.id)));
  if (correct.some((value) => !Number.isInteger(value) || value < 0 || value > 3)) return null;
  const targets = balancedTargets(questions.length, seedText);
  return questions.map((question, index) => orderForQuestion(correct[index], targets[index], seedText + ":" + question.id));
}

module.exports = { hashSeed, balancedTargets, balancedOptionOrders, hasLongRun };
