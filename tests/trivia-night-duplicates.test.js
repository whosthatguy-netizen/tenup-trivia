'use strict';
// The printable trivia night pack must not reuse questions from the bonus quizzes or question hubs.
// Repeated questions across pages are duplicate content and weaken the site for AdSense review.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/<[^>]+>/g, '');
const normalize = (s) => decode(s).normalize('NFKC').toLowerCase().replace(/^\s*\d+\.\s*/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const STOP = new Set(('a an the of in on at to for from by with and or is are was were be been which what who whom whose where when why how many much does do did ' +
  'this that these those it its as into than then there their they you your has have had can could would should will').split(' '));
const tokens = (s) => new Set(normalize(s).split(' ').filter((w) => w && !STOP.has(w)));
function jaccard(a, b) {
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

function packQuestions() {
  const html = read('trivia-night.html');
  const rounds = [...html.matchAll(/<section class="pack-round">([\s\S]*?)<\/section>/g)];
  return rounds.flatMap((r) => [...r[1].matchAll(/<li>([\s\S]*?)<span class="answer-line">/g)].map((m) => decode(m[1]).trim()));
}

function packAnswers() {
  const html = read('trivia-night.html');
  return [...html.matchAll(/<section class="pack-key">([\s\S]*?)<\/section>/g)]
    .flatMap((k) => [...k[1].matchAll(/<li>\s*<strong>([\s\S]*?)<\/strong>\s*(?:—|-)\s*([\s\S]*?)<a href="(https?:[^"]+)"/g)]
      .map((m) => ({ answer: decode(m[1]).trim(), explanation: decode(m[2]).trim(), source: m[3] })));
}

// Every question on the bonus quiz pages (data-quiz-score) and the question hubs (h3 numbered questions).
function libraryQuestions() {
  const out = [];
  for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'trivia-night.html' && f !== '404.html')) {
    const html = read(file);
    for (const m of html.matchAll(/<(h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      const text = decode(m[2]).replace(/\s+/g, ' ').trim();
      if (/^\d+\.\s/.test(text) && /\?$/.test(text)) out.push({ file, text });
    }
  }
  return out;
}

test('trivia night pack has five rounds of ten questions and a matching sourced host key', () => {
  const html = read('trivia-night.html');
  assert.equal((html.match(/<section class="pack-round">/g) || []).length, 5, 'five rounds');
  assert.equal((html.match(/<section class="pack-key">/g) || []).length, 5, 'five host key rounds');
  const questions = packQuestions();
  const answers = packAnswers();
  assert.equal(questions.length, 50, 'pack should have 50 questions');
  assert.equal(answers.length, 50, 'host key should have 50 sourced answers');
  for (const a of answers) {
    assert.ok(a.answer.length > 0, 'empty host key answer');
    const sentences = a.explanation.split(/(?<=[.!?][”"’)]?)\s+/).filter((s) => /[A-Za-z0-9]/.test(s)).length;
    assert.ok(sentences >= 2 && sentences <= 3, 'explanation should be 2-3 sentences (' + sentences + '): ' + a.answer);
  }
  for (const mode of ['all', 'questions', 'score', 'key']) {
    assert.ok(html.includes('data-mode="' + mode + '"'), 'print button missing: ' + mode);
  }
  assert.match(html, /<script src="\/print-pack\.js\?v=[0-9a-f]+" defer><\/script>/, 'print script missing');
});

test('trivia night pack questions are unique within the pack', () => {
  const seen = new Map();
  for (const q of packQuestions()) {
    const key = normalize(q);
    assert.ok(!seen.has(key), 'trivia-night.html repeats its own question: ' + q);
    seen.set(key, q);
  }
});

test('trivia night pack does not repeat any bonus quiz or hub question', () => {
  const library = libraryQuestions();
  assert.ok(library.length >= 650, 'expected the full library and hubs, found ' + library.length + ' questions');
  const byKey = new Map(library.map((q) => [normalize(q.text), q]));
  const duplicates = [];
  for (const q of packQuestions()) {
    const hit = byKey.get(normalize(q));
    if (hit) duplicates.push(q + '  ==  ' + hit.file + ': ' + hit.text);
    const tq = tokens(q);
    for (const other of library) {
      const score = jaccard(tq, tokens(other.text));
      if (score >= 0.8) duplicates.push(q + '  ~=  ' + other.file + ': ' + other.text);
    }
  }
  assert.deepEqual(duplicates, [], 'trivia night pack overlaps the quiz library:\n' + duplicates.join('\n'));
});
