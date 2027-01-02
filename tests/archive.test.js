'use strict';
// Daily Ten archive: past-only filtering, completeness, rendering and sitemap.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const archive = require('../api/_lib/archive');
const { balancedOptionOrders } = require('../api/_lib/option-order');

const CATS = ['geography', 'movies', 'music', 'sports', 'history', 'science', 'food', 'pop', 'general', 'wildcard'];

function makeDay(date, { count = 10, status = 'published', tweak = null, picture = false } = {}) {
  const id = 'c-' + date;
  const challenge = { id, challenge_date: date, status };
  const links = [];
  const questions = [];
  for (let slot = 1; slot <= count; slot += 1) {
    const qid = date + '-q' + slot;
    links.push({ challenge_id: id, question_id: qid, slot });
    questions.push({
      id: qid,
      category: CATS[slot - 1],
      difficulty: 'medium',
      prompt: 'Question ' + slot + ' for ' + date + '?',
      options: ['Alpha ' + slot, 'Bravo ' + slot, 'Charlie ' + slot, 'Delta ' + slot],
      correct_index: 1,
      explanation: 'First sentence for ' + qid + '. Second sentence adds context.',
      source_url: 'https://example.org/' + qid,
      image_url: picture && slot === 3 ? '/images/q/q-06.webp' : null,
      image_alt: picture && slot === 3 ? 'A picture of something' : null,
    });
  }
  if (tweak) tweak({ challenge, links, questions });
  return { challenge, links, questions };
}

function dataset(days) {
  return {
    challenges: days.map((d) => d.challenge),
    links: days.flatMap((d) => d.links),
    questions: days.flatMap((d) => d.questions),
  };
}

const TODAY = '2026-12-27';

test('archive includes only published days strictly before today (New York date)', () => {
  const data = dataset([
    makeDay('2026-12-24'),
    makeDay('2026-12-25'),
    makeDay('2026-12-26', { status: 'draft' }),
    makeDay(TODAY),
    makeDay('2026-12-28'),
    makeDay('2027-01-15'),
  ]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  assert.deepEqual(days.map((d) => d.date), ['2026-12-24', '2026-12-25']);
  // The day after, yesterday's game becomes available.
  const later = archive.buildArchiveDays({ ...data, today: '2026-12-28' });
  assert.deepEqual(later.map((d) => d.date), ['2026-12-24', '2026-12-25', TODAY]);
});

test('days with fewer than 10 complete questions get no page', () => {
  const data = dataset([
    makeDay('2026-12-20', { count: 9 }),
    makeDay('2026-12-21', { tweak: ({ questions }) => { questions[4].explanation = ''; } }),
    makeDay('2026-12-22', { tweak: ({ questions }) => { questions[2].options = ['A', 'B', 'C']; } }),
    makeDay('2026-12-23', { tweak: ({ questions }) => { questions[0].correct_index = 7; } }),
    makeDay('2026-12-24', { tweak: ({ links }) => { links[9].question_id = links[0].question_id; } }),
    makeDay('2026-12-25', { tweak: ({ questions }) => { questions[1].prompt = '  '; } }),
    makeDay('2026-12-26'),
  ]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  assert.deepEqual(days.map((d) => d.date), ['2026-12-26']);
});

test('day page renders real HTML with questions, options, answers, explanations and pictures', () => {
  const data = dataset([makeDay('2026-12-21'), makeDay('2026-12-22', { picture: true }), makeDay('2026-12-23')]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  const day = days[1];
  const html = archive.renderDayPage(day, days);
  assert.match(html, /<title>Daily Ten Answers for December 22, 2026 \| TenUp<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/www\.tenuptrivia\.com\/archive\/2026-12-22">/);
  assert.match(html, /<meta name="description" content="[^"]{50,170}">/);
  assert.match(html, /<h1>Daily Ten answers: Tuesday, December 22, 2026<\/h1>/);
  assert.equal((html.match(/<section class="library-question archive-question"/g) || []).length, 10);
  assert.equal((html.match(/<details><summary>Show the answer and explanation<\/summary>/g) || []).length, 10);
  for (const q of day.questions) {
    assert.ok(html.includes(q.prompt), 'prompt missing: ' + q.prompt);
    for (const option of q.options) assert.ok(html.includes(option), 'option missing: ' + option);
    assert.ok(html.includes(q.explanation), 'explanation missing');
    assert.ok(html.includes('Answer: ' + 'ABCD'[q.displayCorrect] + '. ' + q.displayOptions[q.displayCorrect]), 'answer missing');
  }
  assert.match(html, /<img class="question-image" src="\/images\/q\/q-06\.webp" alt="A picture of something"/);
  assert.match(html, /href="\/"[^>]*>Play today’s Daily Ten<\/a>/);
  assert.match(html, /rel="prev" href="\/archive\/2026-12-21"/);
  assert.match(html, /rel="next" href="\/archive\/2026-12-23"/);
  assert.match(html, /href="\/geography-quiz"/);
  assert.match(html, /ca-pub-4528292128115826/);
  assert.doesNotMatch(html, /<ins class="adsbygoogle"/);
  assert.match(html, /href="\/styles\.css\?v=[0-9a-f]{10}"/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const quiz = ld['@graph'].find((n) => n['@type'] === 'Quiz');
  assert.equal(quiz.hasPart.length, 10);
  assert.ok(ld['@graph'].some((n) => n['@type'] === 'BreadcrumbList'));
  // Options are shown in the same balanced order as the live game.
  const correctById = new Map(day.questions.map((q) => [q.id, q.correct_index]));
  const seed = 'daily:' + day.date + ':' + day.id + ':' + day.questions.map((q) => q.id).join(',');
  const orders = balancedOptionOrders(day.questions, correctById, seed);
  day.questions.forEach((q, i) => assert.deepEqual(q.displayOptions, orders[i].map((s) => q.options[s])));
});

test('first and last archived days link only to existing neighbours', () => {
  const data = dataset([makeDay('2026-12-21'), makeDay('2026-12-22')]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  const first = archive.renderDayPage(days[0], days);
  const last = archive.renderDayPage(days[1], days);
  assert.doesNotMatch(first, /rel="prev"/);
  assert.match(first, /rel="next" href="\/archive\/2026-12-22"/);
  assert.match(last, /rel="prev" href="\/archive\/2026-12-21"/);
  assert.doesNotMatch(last, /rel="next"/);
});

test('rendered content is HTML-escaped', () => {
  const data = dataset([makeDay('2026-12-22', { tweak: ({ questions }) => { questions[0].prompt = '<script>alert(1)<\/script> & more?'; } })]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  const html = archive.renderDayPage(days[0], days);
  assert.ok(!html.includes('<script>alert(1)<\/script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; more?'));
});

test('hub lists archived days by month, newest first', () => {
  const data = dataset([makeDay('2026-12-25'), makeDay('2026-12-26'), makeDay(TODAY)]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  const html = archive.renderHubPage(days);
  assert.match(html, /<link rel="canonical" href="https:\/\/www\.tenuptrivia\.com\/archive">/);
  assert.match(html, /<h2>December 2026<\/h2>/);
  assert.ok(html.indexOf('/archive/2026-12-26') < html.indexOf('/archive/2026-12-25'));
  assert.ok(!html.includes('/archive/' + TODAY));
  assert.match(html, /Play today’s Daily Ten/);
});

test('archive sitemap lists the hub and every archived past day only', () => {
  const data = dataset([makeDay('2026-12-25'), makeDay('2026-12-26'), makeDay(TODAY), makeDay('2026-12-28')]);
  const days = archive.buildArchiveDays({ ...data, today: TODAY });
  const xml = archive.renderSitemap(days);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, [
    'https://www.tenuptrivia.com/archive',
    'https://www.tenuptrivia.com/archive/2026-12-25',
    'https://www.tenuptrivia.com/archive/2026-12-26',
  ]);
  assert.match(xml, /<loc>https:\/\/www\.tenuptrivia\.com\/archive\/2026-12-26<\/loc><lastmod>2026-12-28<\/lastmod>/);
  assert.match(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/www\.tenuptrivia\.com\/archive-sitemap\.xml/);
});

// ---- handler ------------------------------------------------------------------------------
function fakeSupabase(data, log) {
  const rows = { tenup_daily_challenges: data.challenges, tenup_challenge_questions: data.links, tenup_questions: data.questions };
  return {
    from(table) {
      log.push(table);
      const filters = [];
      const builder = {
        select() { return builder; },
        eq(k, v) { filters.push((r) => r[k] === v); return builder; },
        lt(k, v) { filters.push((r) => String(r[k]) < v); return builder; },
        in(k, values) { filters.push((r) => values.includes(r[k])); return builder; },
        order() { return builder; },
        limit() { return Promise.resolve({ data: rows[table].filter((r) => filters.every((f) => f(r))), error: null }); },
      };
      return builder;
    },
  };
}

function fakeRes() {
  const res = { headers: {}, statusCode: 200, body: undefined };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.end = (body) => { res.body = body; };
  return res;
}

test('handler serves hub, past day, sitemap; 404s today, future, incomplete and invalid dates', async () => {
  const serverLib = require('../api/_lib/server');
  const data = dataset([makeDay('2026-12-20', { count: 8 }), makeDay('2026-12-25'), makeDay('2026-12-26'), makeDay(TODAY), makeDay('2026-12-28')]);
  const log = [];
  const original = serverLib.getSupabase;
  const originalToday = serverLib.currentNewYorkDate;
  serverLib.getSupabase = () => fakeSupabase(data, log);
  serverLib.currentNewYorkDate = () => TODAY;
  const handlerPath = require.resolve('../api/archive.js');
  delete require.cache[handlerPath];
  const handler = require(handlerPath);
  try {
    const call = async (url, method = 'GET') => { const res = fakeRes(); await handler({ url, method, headers: { host: 'www.tenuptrivia.com' } }, res); return res; };
    const hub = await call('/api/archive?view=hub');
    assert.equal(hub.statusCode, 200);
    assert.match(hub.headers['content-type'], /text\/html/);
    assert.match(hub.body, /\/archive\/2026-12-26/);

    const day = await call('/api/archive?date=2026-12-26');
    assert.equal(day.statusCode, 200);
    assert.match(day.body, /Question 10 for 2026-12-26\?/);
    assert.match(day.headers['cache-control'], /s-maxage/);

    const byPath = await call('/archive/2026-12-25');
    assert.equal(byPath.statusCode, 200);

    for (const url of ['/api/archive?date=' + TODAY, '/api/archive?date=2026-12-28', '/api/archive?date=2026-12-20', '/api/archive?date=2026-02-30', '/api/archive?date=nope', '/api/archive?date=2026-12-01']) {
      const res = await call(url);
      assert.equal(res.statusCode, 404, url);
      assert.match(res.headers['x-robots-tag'], /noindex/);
      assert.ok(!res.body.includes('Question 1 for'), url + ' leaked questions');
    }

    const sitemap = await call('/api/archive?view=sitemap');
    assert.equal(sitemap.statusCode, 200);
    assert.match(sitemap.headers['content-type'], /xml/);
    assert.deepEqual([...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), [
      'https://www.tenuptrivia.com/archive',
      'https://www.tenuptrivia.com/archive/2026-12-25',
      'https://www.tenuptrivia.com/archive/2026-12-26',
    ]);

    const head = await call('/api/archive?view=hub', 'HEAD');
    assert.equal(head.statusCode, 200);
    assert.equal(head.body, undefined);
    const post = await call('/api/archive?view=hub', 'POST');
    assert.equal(post.statusCode, 405);
  } finally {
    serverLib.getSupabase = original;
    serverLib.currentNewYorkDate = originalToday;
    delete require.cache[handlerPath];
  }
});

test('archive routes are wired through vercel.json rewrites and linked site-wide', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const rewrites = new Map(config.rewrites.map((r) => [r.source, r.destination]));
  assert.equal(rewrites.get('/archive'), '/api/archive?view=hub');
  assert.equal(rewrites.get('/archive/:date'), '/api/archive?date=:date');
  assert.equal(rewrites.get('/archive-sitemap.xml'), '/api/archive?view=sitemap');
  for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
    assert.ok(fs.readFileSync(path.join(root, file), 'utf8').includes('href="/archive"'), file + ' missing archive link');
  }
});
