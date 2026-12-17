'use strict';
// Site-wide SEO and content integrity checks. Runs on every static .html page so new quiz waves
// cannot ship duplicate metadata, broken links, invalid structured data or repeated questions.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const BASE = 'https://www.tenuptrivia.com';
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html')).sort();
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const route = (file) => (file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, ''));
const meta = (html, attr, name) => {
  const m = html.match(new RegExp('<meta[^>]+' + attr + '="' + name + '"[^>]*content="([^"]*)"', 'i'));
  return m ? decode(m[1]) : null;
};
const isNoindex = (html) => /<meta[^>]+name="robots"[^>]+noindex/i.test(html);

test('every page has a unique, reasonably sized title and meta description', () => {
  const titles = new Map();
  const descriptions = new Map();
  for (const file of pages) {
    const html = read(file);
    const title = decode(html.match(/<title>([^<]+)<\/title>/i)?.[1] || '');
    const description = meta(html, 'name', 'description') || '';
    assert.ok(title.length >= 10 && title.length <= 70, file + ' title length ' + title.length + ': ' + title);
    assert.ok(description.length >= 50 && description.length <= 170, file + ' description length ' + description.length);
    assert.ok(!titles.has(title), file + ' duplicates title of ' + titles.get(title));
    assert.ok(!descriptions.has(description), file + ' duplicates description of ' + descriptions.get(description));
    titles.set(title, file);
    descriptions.set(description, file);
  }
});

test('every page has exactly one h1 and a self-referencing canonical URL', () => {
  for (const file of pages) {
    const html = read(file);
    assert.equal((html.match(/<h1[\s>]/gi) || []).length, 1, file + ' h1 count');
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
    const expected = BASE + route(file);
    assert.equal(canonical, expected, file + ' canonical');
  }
});

test('every page has Open Graph tags and the favicon', () => {
  for (const file of pages) {
    const html = read(file);
    for (const prop of ['og:title', 'og:description', 'og:image']) assert.ok(meta(html, 'property', prop), file + ' missing ' + prop);
    assert.equal(meta(html, 'property', 'og:image'), BASE + '/og-image.png', file + ' og:image');
    assert.match(html, /<link rel="icon" href="\/favicon\.ico"/, file + ' missing favicon.ico');
  }
});

test('every JSON-LD block parses, and quiz pages carry Quiz and BreadcrumbList data', () => {
  for (const file of pages) {
    const html = read(file);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const types = [];
    for (const block of blocks) {
      let data;
      assert.doesNotThrow(() => { data = JSON.parse(block); }, file + ' invalid JSON-LD');
      for (const node of data['@graph'] || [data]) types.push(node['@type']);
    }
    if (html.includes('data-quiz-score')) {
      assert.ok(types.includes('Quiz'), file + ' missing Quiz JSON-LD');
      assert.ok(types.includes('BreadcrumbList'), file + ' missing BreadcrumbList JSON-LD');
    }
  }
  assert.ok(read('index.html').includes('"@type": "WebSite"'), 'homepage WebSite JSON-LD');
  assert.ok(read('trivia.html').includes('"@type": "ItemList"'), 'library ItemList JSON-LD');
});

test('every internal link resolves to a real page', () => {
  const exists = (r) => {
    if (r === '/') return true;
    const target = r.slice(1);
    return fs.existsSync(path.join(root, target)) || fs.existsSync(path.join(root, target + '.html'));
  };
  for (const file of pages) {
    for (const m of read(file).matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
      const r = m[1];
      if (r.startsWith('//') || r.startsWith('/api/')) continue;
      assert.ok(exists(r), file + ' broken internal link ' + r);
    }
  }
  for (const m of read('app.js').matchAll(/href: "(\/[^"]+)"/g)) assert.ok(exists(m[1]), 'app.js broken link ' + m[1]);
});

test('every indexable page is in sitemap.xml with a lastmod date', () => {
  const sitemap = read('sitemap.xml');
  const entries = new Map([...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)].map((m) => [m[1], m[2]]));
  for (const file of pages) {
    const html = read(file);
    if (isNoindex(html)) continue;
    const loc = BASE + route(file);
    assert.ok(entries.has(loc), file + ' missing from sitemap');
    assert.match(entries.get(loc) || '', /^\d{4}-\d{2}-\d{2}$/, file + ' missing lastmod');
  }
});

test('no quiz question is repeated across bonus quizzes, and every quiz is in the library', () => {
  const seen = new Map();
  const library = read('trivia.html');
  for (const file of pages) {
    const html = read(file);
    if (!html.includes('data-quiz-score')) continue;
    assert.ok(library.includes('href="' + route(file) + '"'), file + ' not linked from /trivia');
    for (const q of html.matchAll(/<section\b[^>]*\bdata-question\b[^>]*>[\s\S]*?<h2>([^<]+)<\/h2>/g)) {
      const key = decode(q[1]).replace(/^\d+\.\s*/, '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      assert.ok(!seen.has(key), file + ' repeats a question from ' + seen.get(key) + ': ' + q[1]);
      seen.set(key, file);
    }
  }
});
