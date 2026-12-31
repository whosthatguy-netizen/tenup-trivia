'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const pages = fs.readdirSync(root).filter(f => f.endsWith('.html') && f !== '404.html');
const decode = s => s.replace(/<[^>]*>/g, '').replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) =>
  String.fromCodePoint(n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : parseInt(n, 10)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const normalize = s => decode(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/^\s*\d+\.\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const STOP = new Set(('a an the of in on at to for from by with and or is are was were be been which what who whom whose where when why how many much does do did this that these those it its as into than then there their they you your has have had can could would should will known called name').split(' '));
const tokens = s => new Set(normalize(s).split(' ').filter(w => w && !STOP.has(w)));
function similarity(a, b) {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n || 1);
}
function duplicate(a, b) {
  if (a.key === b.key) return true;
  const score = similarity(a.tokens, b.tokens);
  return score >= 0.55 || (a.answer.length > 2 && a.answer === b.answer && score >= 0.35);
}
function item(file, q, a, extra = {}) {
  return { file, q: decode(q), key: normalize(q), tokens: tokens(q), answer: normalize(a || ''), ...extra };
}
function collect() {
  const all = [];
  for (const file of pages) {
    const html = read(file);
    const interactive = /<section class="library-question"[^>]*>[\s\S]*?<\/section>/g;
    for (const m of html.matchAll(interactive)) {
      const heading = m[0].match(/<h2>([\s\S]*?)<\/h2>/);
      if (!heading) continue;
      const details = m[0].match(/<details\b[^>]*>([\s\S]*?)<\/details>/);
      const answer = details?.[1].match(/<strong>([\s\S]*?)<\/strong>\s*(?:—|-)\s*([\s\S]*?)<\/p>/);
      const source = details?.[1].match(/href="(https:\/\/[^"]+)"/)?.[1];
      all.push(item(file, heading[1], answer?.[1], {
        added: /<details[^>]*data-new-question/.test(m[0]), explanation: decode(answer?.[2] || ''), source
      }));
    }
    const rest = html.replace(interactive, '');
    for (const m of rest.matchAll(/<(h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      const q = decode(m[2]);
      if (/^\d+\.\s/.test(q) && q.endsWith('?')) {
        const tail = rest.slice(m.index + m[0].length, m.index + m[0].length + 1500);
        const boundary = tail.search(/<h[23]\b/);
        const block = boundary < 0 ? tail : tail.slice(0, boundary);
        all.push(item(file, q, block.match(/<strong>([\s\S]*?)<\/strong>/)?.[1]));
      }
    }
  }
  const night = read('trivia-night.html');
  const rounds = [...night.matchAll(/<section class="pack-round">([\s\S]*?)<\/section>/g)];
  const keys = [...night.matchAll(/<section class="pack-key">([\s\S]*?)<\/section>/g)];
  rounds.forEach((r, i) => {
    const qs = [...r[1].matchAll(/<li>([\s\S]*?)<span class="answer-line">/g)];
    const as = [...(keys[i]?.[1] || '').matchAll(/<li>\s*<strong>([\s\S]*?)<\/strong>/g)];
    qs.forEach((q, j) => all.push(item('trivia-night.html', q[1], as[j]?.[1])));
  });
  return all;
}
function printablePacks() {
  return [...read('printable-trivia.html').matchAll(/<div class="printable-pack" id="pack-([^"]+)" data-printable-pack="[^"]+">([\s\S]*?)<\/details><\/section><\/div>/g)]
    .map(m => {
      const qs = [...m[2].matchAll(/<li data-print-question><span class="print-question">([\s\S]*?)<\/span><ol[^>]*>([\s\S]*?)<\/ol>/g)]
        .map(q => ({ q: decode(q[1]), choices: [...q[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(c => decode(c[1])) }));
      const as = [...m[2].matchAll(/<li><strong>([A-D])\. ([\s\S]*?)<\/strong> — ([\s\S]*?) <a href="(https:[^"]+)"[^>]*>Source<\/a><\/li>/g)]
        .map(a => ({ letter: a[1], answer: decode(a[2]), explanation: decode(a[3]), source: decode(a[4]) }));
      return { id: m[1], qs, as };
    });
}
function corpus() {
  const all = collect();
  for (const p of printablePacks()) p.qs.forEach((q, i) => all.push(item('printable-trivia.html', q.q, p.as[i]?.answer, {
    added: true, explanation: p.as[i]?.explanation || '', source: p.as[i]?.source
  })));
  for (const a of JSON.parse(read('tests/fixtures/archived-daily-questions.json'))) all.push(item(a.file, a.q, a.a));
  return all;
}

test('expanded, seasonal and audience quizzes have the requested number of sourced questions', () => {
  const lengths = {
    'world-war-2-trivia-quiz.html': 50, 'tv-trivia-quiz.html': 50, 'space-trivia-quiz.html': 50,
    'valentines-day-trivia-quiz.html': 25, 'st-patricks-day-trivia-quiz.html': 25,
    'march-madness-trivia-quiz.html': 25, 'easter-trivia-quiz.html': 25,
    'trivia-for-adults.html': 25, 'trivia-for-seniors.html': 25, 'trivia-for-teens.html': 25,
    'kids-trivia-questions.html': 35,
    'american-history-quiz.html': 50,
    'greek-mythology-quiz.html': 50,
    'inventions-trivia-quiz.html': 50,
    'human-body-quiz.html': 50,
    'pop-culture-trivia.html': 50,
    'art-history-quiz.html': 50,
    'sports-trivia.html': 50,
    'ancient-history-quiz.html': 50,
    'us-national-parks-quiz.html': 50,
    'holiday-trivia-quiz.html': 50,
    'literature-trivia-quiz.html': 50,
    'solar-system-quiz.html': 50,
    'world-capitals-quiz.html': 50,
    'general-knowledge-trivia.html': 50,
    'music-trivia.html': 50,
    'wildcard-trivia.html': 50,
    'world-landmarks-quiz.html': 50
  };
  const all = collect();
  for (const [file, minimum] of Object.entries(lengths)) {
    const qs = all.filter(q => q.file === file);
    assert.ok(qs.length >= minimum, file + ' needs at least ' + minimum + ' questions');
    const html = read(file);
    assert.match(html, /<\/h1><p class="quiz-intro[^"]*" data-quiz-intro>[\s\S]*?<\/p><dl class="quiz-overview">/, file + ' structured introduction');
    assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large">/, file);
    const schemaBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    const quiz = schemaBlocks.flatMap(s => s['@graph'] || [s]).find(s => s['@type'] === 'Quiz');
    assert.equal(quiz.hasPart.length, qs.length, file + ' structured data');
    quiz.hasPart.forEach((q, i) => assert.equal(normalize(q.text), qs[i].key, file + ' schema question ' + (i + 1)));
  }
  const added = corpus().filter(q => q.added);
  assert.equal(added.length, 1031, 'all new questions are extracted');
  for (const q of added) {
    assert.match(q.source || '', /^https:\/\/en\.wikipedia\.org\/wiki\/.+/, q.file + ': ' + q.q);
    assert.ok(q.explanation.length >= 30, q.file + ' explanation: ' + q.q);
    assert.ok(q.answer.length > 0, q.file + ' answer: ' + q.q);
    assert.doesNotMatch(q.q, /PLACEHOLDER|\bTODO\b/, q.q);
  }
});

test('new questions do not duplicate questions within a page, across quizzes or in the daily archive', () => {
  const all = corpus();
  const found = [];
  for (let i = 0; i < all.length; i++) {
    if (!all[i].added) continue;
    for (let j = 0; j < all.length; j++) {
      if (i === j || (all[j].added && j < i)) continue;
      if (duplicate(all[i], all[j])) found.push(all[i].file + ': ' + all[i].q + ' == ' + all[j].file + ': ' + all[j].q);
    }
  }
  assert.deepEqual(found, []);
});

test('printable trivia collection has three separate printable packs and matching answer keys', () => {
  const html = read('printable-trivia.html');
  const packs = printablePacks();
  assert.equal(packs.length, 3);
  for (const p of packs) {
    assert.equal(p.qs.length, 10, p.id);
    assert.equal(p.as.length, 10, p.id);
    p.qs.forEach((q, i) => {
      assert.equal(q.choices.length, 4, q.q);
      assert.equal(new Set(q.choices).size, 4, q.q);
      assert.equal(q.choices['ABCD'.indexOf(p.as[i].letter)], p.as[i].answer, q.q);
    });
    for (const mode of ['questions', 'keys', 'both']) {
      assert.ok(html.includes('data-print-pack="' + p.id + '" data-print-content="' + mode + '"'));
    }
  }
  assert.match(html, /@media print/);
  assert.match(html, /<script src="\/printable-trivia\.js\?v=[0-9a-f]+" defer><\/script>/);
});

test('new and expanded quiz pages are indexed by the library and receive inbound links', () => {
  const files = Object.keys(JSON.parse(read('tests/fixtures/quiz-lengths.json'))).concat('printable-trivia.html');
  const sitemap = read('pages-sitemap.xml');
  for (const file of files) {
    const route = '/' + file.replace(/\.html$/, '');
    const href = 'href="' + route + '"';
    assert.ok(read('trivia.html').includes(href), route + ' missing from library');
    assert.ok(sitemap.includes('<loc>https://www.tenuptrivia.com' + route + '</loc>'), route + ' missing from sitemap');
    const inbound = pages.filter(f => f !== file && read(f).includes(href));
    assert.ok(inbound.length >= 3, route + ' inbound links: ' + inbound.join(', '));
  }
});
