'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const HUBS = ['pub-trivia-questions.html', 'hard-trivia-questions.html', 'family-trivia-questions.html', '90s-trivia-questions.html'];

test('every 25-question hub offers Host / Print Mode with show-all and print buttons', () => {
  for (const file of HUBS) {
    const html = read(file);
    assert.match(html, /<script src="\/host-mode\.js(\?v=[0-9a-f]+)?" defer><\/script>/, file + ' missing host-mode.js');
    const tools = html.match(/<section class="host-tools"[\s\S]*?<\/section>/)?.[0];
    assert.ok(tools, file + ' missing host tools');
    assert.match(tools, /Host \/ Print Mode/, file + ' missing Host / Print Mode label');
    assert.match(tools, /data-host-toggle/, file + ' missing show/hide all answers toggle');
    assert.match(tools, /data-print-mode="host"/, file + ' missing host sheet print button');
    assert.match(tools, /data-print-mode="questions"/, file + ' missing questions-only print button');
    const questions = (html.match(/<section class="(?:hub|library)-question"/g) || []).length;
    assert.equal(questions, 25, file + ' should have 25 questions');
  }
});

test('host mode script toggles answers and prints, and print CSS hides navigation, ads and footer', () => {
  const js = read('host-mode.js');
  assert.match(js, /window\.print\(\)/);
  assert.match(js, /details/);
  const css = read('styles.css');
  const printCss = css.slice(css.indexOf('@media print')) + css.slice(css.indexOf('/* Host / Print Mode'));
  for (const sel of ['.topbar', '.seo-footer']) assert.ok(printCss.includes(sel), 'print CSS should hide ' + sel);
  assert.match(css, /body\[data-print-mode\] \.adsbygoogle/);
  assert.match(css, /body\[data-print-mode="questions"\] details/);
});

test('the five new bonus quizzes and the 90s hub are linked from the trivia library', () => {
  const library = read('trivia.html');
  for (const href of ['/baseball-trivia-quiz', '/classic-video-game-trivia-quiz', '/insect-trivia-quiz', '/aviation-trivia-quiz', '/famous-explorers-quiz', '/90s-trivia-questions']) {
    assert.ok(library.includes('href="' + href + '"'), 'library missing ' + href);
  }
  const app = read('app.js');
  for (const href of ['/baseball-trivia-quiz', '/classic-video-game-trivia-quiz', '/insect-trivia-quiz', '/aviation-trivia-quiz', '/famous-explorers-quiz']) {
    assert.ok(app.includes('href: "' + href + '"'), 'app.js missing ' + href);
  }
});
