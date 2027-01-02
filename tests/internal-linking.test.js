'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const archive = require('../api/_lib/archive');

const root = path.join(__dirname, '..');
const BASE = 'https://www.tenuptrivia.com';
const ROBOTS = '<meta name="robots" content="index, follow, max-image-preview:large">';
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const topics = JSON.parse(read('tests/fixtures/quiz-topics.json'));
const route = (f) => f === 'index.html' ? '/' : '/' + f.slice(0, -5);
const fileFor = (r) => r === '/' ? 'index.html' : r.slice(1) + '.html';
const pages = fs.readdirSync(root).filter(f => f.endsWith('.html'));
const noindex = h => /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(h);
const decode = s => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, '');

function quizPages() {
  return pages.filter(f => {
    if (['404.html', 'index.html', 'trivia.html', 'how-to-play.html', 'trivia-study-guide.html'].includes(f)) return false;
    const h = read(f);
    if (f === 'trivia-night.html' || f === 'printable-trivia.html' || h.includes('data-quiz-score')) return true;
    return [...h.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/g)].some(m => {
      const s = decode(m[1]).trim();
      return /^\d+\.\s/.test(s) && s.endsWith('?');
    });
  }).map(route).sort();
}

function links(h) {
  const main = h.match(/<main\b[^>]*>([\s\S]*)<\/main>/)?.[1] || '';
  // Count only visible, crawlable content links, not navigation, footers or noscript fallbacks.
  const clean = main.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const out = new Set();
  for (const m of clean.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/gi)) {
    if (/\brel="[^"]*\bnofollow\b/i.test(m[0])) continue;
    let u;
    try { u = new URL(m[1].replace(/&amp;/g, '&'), BASE); } catch { continue; }
    if (u.origin !== BASE) continue;
    let p = u.pathname.replace(/\.html$/, '');
    if (p.length > 1) p = p.replace(/\/$/, '');
    out.add(p || '/');
  }
  return out;
}

test('every quiz has at least three inbound content links from related quizzes or category hubs', () => {
  const quizzes = quizPages();
  assert.deepEqual(quizzes, Object.keys(topics).sort(), 'topic map must include every quiz and no removed quiz');
  const graph = new Map(pages.filter(f => !noindex(read(f))).map(f => [route(f), links(read(f))]));
  for (const q of quizzes) {
    const relevant = new Set([topics[q].hub, ...topics[q].related]);
    // Category hubs can also link down to their topic quizzes.
    for (const [other, data] of Object.entries(topics)) {
      if (other !== q && data.cluster === topics[q].cluster && data.hub === other && topics[q].hub === other) relevant.add(other);
    }
    const incoming = [...graph].filter(([src, dst]) => {
      if (src === q || !dst.has(q)) return false;
      return src === '/trivia' || relevant.has(src);
    }).map(([src]) => src);
    assert.ok(incoming.length >= 3, q + ' has only ' + incoming.length + ' relevant inbound links: ' + incoming.join(', '));
  }
});

test('every quiz has a related quizzes block and the quiz index links to every quiz', () => {
  const quizzes = quizPages();
  const index = links(read('trivia.html'));
  const home = links(read('index.html'));
  assert.ok(home.has('/trivia'));
  for (const q of quizzes) {
    assert.ok(home.has(q) || index.has(q), q + ' is missing from homepage and quiz index');
    assert.ok(index.has(q), q + ' is missing from /trivia');
    const block = read(fileFor(q)).match(/<section\b[^>]*aria-label="Related quizzes"[^>]*>([\s\S]*?)<\/section>/);
    assert.ok(block, q + ' missing Related quizzes block');
    const blockLinks = links('<main>' + block[1] + '</main>');
    assert.ok(!blockLinks.has(q), q + ' links to itself as related');
    assert.ok([...blockLinks].filter(p => quizzes.includes(p)).length >= 3, q + ' needs at least three related quizzes');
  }
  for (const hub of ['index.html', 'trivia.html']) {
    const h = read(hub);
    const section = h.match(/<section class="(?:home-featured|featured-quizzes)"[\s\S]*?<\/section>/)?.[0] || '';
    const featured = links('<main>' + section + '</main>');
    for (const q of ['/world-war-2-trivia-quiz', '/tv-trivia-quiz', '/space-trivia-quiz', '/trivia-night']) {
      assert.ok(featured.has(q), hub + ' does not feature ' + q);
    }
  }
});

test('every indexable page allows large image previews and noindex pages remain noindex', () => {
  for (const f of pages) {
    const h = read(f);
    const robots = h.match(/<meta\b[^>]*name="robots"[^>]*>/gi) || [];
    assert.equal(robots.length, 1, f + ' robots tag count');
    if (f === '404.html') assert.ok(noindex(h));
    else if (!noindex(h)) assert.equal(robots[0], ROBOTS, f);
  }
  assert.ok(archive.renderHubPage([]).includes(ROBOTS));
  const day = {
    date: '2026-12-20',
    questions: Array.from({length: 10}, (_, i) => ({
      prompt: 'Question ' + i, category: 'history',
      displayOptions: ['A', 'B', 'C', 'D'], displayCorrect: 0, explanation: 'Explanation.'
    }))
  };
  assert.ok(archive.renderDayPage(day, [day]).includes(ROBOTS));
  assert.match(archive.renderNotFoundPage(), /noindex/);
});

test('shared Open Graph images are at least 1200 pixels wide', () => {
  const images = new Set();
  for (const h of [...pages.map(read), archive.renderHubPage([])]) {
    const m = h.match(/<meta\b[^>]*property="og:image"[^>]*content="([^"]+)"/);
    assert.ok(m, 'missing og:image');
    images.add(m[1]);
  }
  for (const image of images) {
    assert.ok(image.startsWith(BASE + '/'), image);
    const data = fs.readFileSync(path.join(root, new URL(image).pathname.slice(1)));
    assert.equal(data.subarray(1, 4).toString(), 'PNG');
    assert.ok(data.readUInt32BE(16) >= 1200, image + ' width ' + data.readUInt32BE(16));
  }
});

test('every quiz has an introductory sentence with its question count and update date', () => {
  for (const q of quizPages()) {
    const h = read(fileFor(q));
    const m = h.match(/<\/h1>\s*<p class="quiz-intro[^"]*" data-quiz-intro>([\s\S]*?)<\/p>/);
    assert.ok(m, q + ' missing intro after h1');
    const count = Number(m[1].match(/\b(\d+)\b/)?.[1]);
    let actual;
    if (q === '/trivia-night') {
      actual = [...h.matchAll(/<section class="pack-round">[\s\S]*?<\/section>/g)].reduce((n, r) => n + (r[0].match(/<li>/g) || []).length, 0);
    } else if (q === '/printable-trivia') {
      actual = (h.match(/data-print-question(?:\s|>)/g) || []).length;
    } else {
      actual = [...h.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/g)].filter(x => {
        const s = decode(x[1]).trim();
        return /^\d+\.\s/.test(s) && s.endsWith('?');
      }).length;
    }
    assert.equal(count, actual, q + ' intro question count');
    assert.match(m[1], /Updated <time datetime="\d{4}-\d{2}-\d{2}">[^<]+<\/time>/, q);
  }
});

test('sitemap index includes static pages, every quiz and the daily archive sitemap', () => {
  const index = read('sitemap.xml');
  assert.match(index, /<sitemapindex\b/);
  const children = [...index.matchAll(/<sitemap><loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(children, [BASE + '/pages-sitemap.xml', BASE + '/archive-sitemap.xml']);
  const xml = read('pages-sitemap.xml');
  const entries = [...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)];
  const urls = entries.map(e => e[1]);
  assert.equal(new Set(urls).size, urls.length, 'duplicate sitemap URL');
  const expected = pages.filter(f => !noindex(read(f))).map(f => BASE + route(f)).sort();
  assert.deepEqual(urls.slice().sort(), expected);
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
  for (const [, url, date] of entries) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(date <= today, url + ' has a future lastmod');
    const introDate = read(fileFor(url.slice(BASE.length))).match(/data-quiz-intro>[\s\S]*?<time datetime="([^"]+)"/)?.[1];
    if (introDate) assert.equal(date, introDate, url + ' intro and sitemap dates differ');
  }
  assert.match(read('robots.txt'), /Sitemap: https:\/\/www\.tenuptrivia\.com\/sitemap\.xml/);
});

test('site pages do not link to unrelated sister websites', () => {
  for (const f of [...pages, 'app.js', 'api/_lib/archive.js']) {
    assert.doesNotMatch(read(f), /(?:href|src)\s*=\s*["'\\]*https?:\/\/(?:www\.)?(?:whosthatguy\.app|homenestiq\.homes)/i, f);
  }
});
