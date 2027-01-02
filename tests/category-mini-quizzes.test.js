'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const decode = s => s.replace(/<[^>]*>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('category collections link to their quiz spokes and receive links back', () => {
  const hubs = {
    'history-trivia-hub': ['/cold-war-trivia-quiz', '/world-war-2-trivia-quiz'],
    'entertainment-trivia-hub': ['/tv-game-show-trivia-quiz', '/tv-trivia-quiz'],
    'science-space-trivia-hub': ['/constellations-trivia-quiz', '/space-trivia-quiz']
  };
  for (const [hub, spokes] of Object.entries(hubs)) {
    const h = read(hub + '.html');
    assert.match(h, /"@type": "CollectionPage"/);
    for (const q of spokes) {
      assert.ok(h.includes('href="' + q + '"'), hub + ' -> ' + q);
      assert.ok(read(q.slice(1) + '.html').includes('href="/' + hub + '"'), q + ' -> ' + hub);
    }
    assert.ok(read('index.html').includes('href="/' + hub + '"'));
    assert.ok(read('trivia.html').includes('href="/' + hub + '"'));
  }
});

test('daily mini-quizzes contain four weeks of five-question rounds matching their source quizzes', () => {
  const h = read('daily-mini-quizzes.html');
  const rounds = [...h.matchAll(/<details class="mini-round"[\s\S]*?<p><a href="[^"]+">Find more quizzes on this subject<\/a>[\s\S]*?<\/details>/g)].map(m => m[0]);
  assert.equal(rounds.length, 28);
  const seen = new Set();
  const positions = [0, 0, 0, 0];
  rounds.forEach((round, index) => {
    const qs = [...round.matchAll(/<article class="library-question" data-mini-question data-source-page="([^"]+)" data-mini-answer="(\d)">([\s\S]*?)<\/article>/g)];
    assert.equal(qs.length, 5, 'round ' + (index + 1));
    const local = [];
    for (const q of qs) {
      const prompt = decode(q[3].match(/<h4>([\s\S]*?)<\/h4>/)[1]).replace(/^\d+\.\s*/, '');
      assert.ok(!seen.has(prompt), 'repeated mini-quiz question: ' + prompt);
      seen.add(prompt);
      const options = [...q[3].matchAll(/data-mini-choice="(\d)">([\s\S]*?)<\/button>/g)].map(m => decode(m[2]));
      assert.equal(new Set(options).size, 4);
      const correct = Number(q[2]);
      positions[correct]++;
      local.push(correct);
      const source = read(q[1].slice(1) + '.html');
      const original = [...source.matchAll(/<section class="library-question"[^>]*data-correct="(\d)"[^>]*>([\s\S]*?)<\/section>/g)]
        .find(m => decode(m[2].match(/<h2>([\s\S]*?)<\/h2>/)?.[1] || '').replace(/^\d+\.\s*/, '') === prompt);
      assert.ok(original, 'missing source question: ' + prompt);
      const originalOptions = [...original[2].matchAll(/data-choice="(\d)">([\s\S]*?)<\/button>/g)].map(m => decode(m[2]));
      assert.equal(options[correct], originalOptions[Number(original[1])], prompt);
      assert.deepEqual([...options].sort(), [...originalOptions].sort(), prompt);
      const link = q[3].match(/<a href="(https:[^"]+)"/)[1];
      assert.ok(original[2].includes('href="' + link + '"'), prompt + ' source');
    }
    assert.deepEqual([...new Set(local)].sort(), [0, 1, 2, 3]);
  });
  assert.equal(seen.size, 140);
  assert.ok(Math.max(...positions) - Math.min(...positions) <= 2);
});

test('daily mini-quiz rotates at midnight Eastern Time and allows choosing another round', () => {
  const code = read('daily-mini-quizzes.js');
  function run(iso) {
    const listeners = {};
    const rounds = Array.from({length: 28}, (_, i) => ({
      id: 'mini-' + (i + 1), dataset: {miniTitle: 'Round ' + i}, hidden: false, open: false,
      querySelectorAll: () => [], querySelector: () => null
    }));
    const picker = {hidden: true};
    const select = {value: '', addEventListener: (name, fn) => { listeners[name] = fn; }};
    const label = {hidden: true, textContent: ''};
    const map = {
      '[data-mini-picker]': picker, '#mini-select': select, '[data-mini-today]': label
    };
    const container = {querySelectorAll: () => rounds, querySelector: s => map[s]};
    class FakeDate extends Date {
      constructor(...args) { super(...(args.length ? args : [iso])); }
    }
    vm.runInNewContext(code, {
      document: {querySelector: s => s === '[data-mini-root]' ? container : null},
      location: {hash: ''}, Intl, Date: FakeDate
    });
    return {rounds, select, label, change: i => { select.value = String(i); listeners.change(); }};
  }
  assert.equal(run('2026-12-28T05:00:00Z').select.value, '0');
  assert.equal(run('2027-01-01T04:59:59Z').select.value, '3');
  const friday = run('2027-01-01T05:00:00Z');
  assert.equal(friday.select.value, '4');
  assert.equal(friday.rounds.filter(r => !r.hidden).length, 1);
  assert.match(friday.label.textContent, /Round 4/);
  assert.equal(run('2027-01-25T05:00:00Z').select.value, '0');
  assert.equal(run('2027-03-15T04:00:00Z').rounds.filter(r => !r.hidden).length, 1);
  friday.change(10);
  assert.equal(friday.rounds[10].hidden, false);
  assert.equal(friday.rounds[4].hidden, true);
});

test('embed code includes a visible credit link to TenUp', () => {
  const h = read('embed-trivia.html');
  assert.ok(h.includes('Trivia by &lt;a href="https://www.tenuptrivia.com/solar-system-quiz"&gt;'));
  assert.ok(h.includes('&lt;a href="https://www.tenuptrivia.com/"&gt;TenUp Trivia&lt;/a&gt;'));
});
