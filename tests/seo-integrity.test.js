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
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html') && f !== '404.html').sort();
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
    if (r === '/' || r === '/archive') return true;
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

test('every indexable page is in pages-sitemap.xml with a lastmod date', () => {
  const sitemap = read('pages-sitemap.xml');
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

// ---- AdSense quality floors -------------------------------------------------------------
const visibleWords = (html) => {
  const main = html.match(/<main[^>]*>([\s\S]*)<\/main>/i)?.[1] || '';
  const text = decode(main.replace(/<(script|style|noscript|textarea)[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  return (text.match(/[A-Za-z0-9’']+/g) || []).length;
};
const TRUST_PAGES = ['about.html', 'how-to-play.html', 'editorial-policy.html', 'embed-trivia.html', 'contact.html', 'trivia-night.html', 'privacy.html', 'terms.html'];

test('library totals: 68 bonus quizzes, 1611 questions and 83 indexable pages', () => {
  const quizzes = pages.filter((f) => read(f).includes('data-quiz-score'));
  assert.equal(quizzes.length, 68, 'bonus quiz count');
  const questions = quizzes.reduce((n, f) => n + (read(f).match(/<section\b[^>]*\bdata-question\b/g) || []).length, 0);
  assert.equal(questions, 1611, 'bonus question count');
  assert.equal(pages.filter((f) => !isNoindex(read(f))).length, 83, 'indexable page count');
  assert.equal((read('pages-sitemap.xml').match(/<loc>/g) || []).length, 83, 'sitemap URL count');
  const list = JSON.parse(read('trivia.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((n) => n['@type'] === 'ItemList');
  assert.equal(list.itemListElement.length, 68, 'ItemList covers every quiz');
});

test('every quiz page and trust page meets a minimum amount of visible, useful content', () => {
  for (const file of pages) {
    const html = read(file);
    const words = visibleWords(html);
    if (html.includes('data-quiz-score')) assert.ok(words >= 550, file + ' has only ' + words + ' visible words (quiz floor 550)');
    if (TRUST_PAGES.includes(file)) assert.ok(words >= 250, file + ' has only ' + words + ' visible words (trust floor 250)');
  }
});

test('every page links home, to the trivia library and to the trust and legal pages', () => {
  for (const file of pages) {
    const html = read(file);
    const footer = html.match(/<footer class="seo-footer">([\s\S]*?)<\/footer>/)?.[1];
    assert.ok(footer, file + ' missing site footer');
    for (const href of ['/', '/trivia', '/about', '/editorial-policy', '/how-to-play', '/contact', '/privacy', '/terms']) {
      assert.ok(footer.includes('href="' + href + '"'), file + ' footer missing ' + href);
    }
    if (file !== 'index.html') {
      const header = html.match(/<header class="topbar">([\s\S]*?)<\/header>/)?.[1] || '';
      assert.ok(header.includes('href="/"') && header.includes('href="/trivia"'), file + ' header must link Home and Trivia library');
    }
  }
});

test('FAQPage structured data matches a visible FAQ section', () => {
  const required = ['how-to-play.html', 'trivia-night.html', 'general-knowledge-trivia.html', 'pub-trivia-questions.html', 'easy-trivia-questions.html', 'hard-trivia-questions.html', 'kids-trivia-questions.html'];
  for (const file of pages) {
    const html = read(file);
    const faqs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).filter((d) => d['@type'] === 'FAQPage');
    if (required.includes(file)) assert.equal(faqs.length, 1, file + ' needs exactly one FAQPage block');
    for (const faq of faqs) {
      assert.ok(faq.mainEntity.length >= 3, file + ' FAQ needs at least 3 questions');
      const visible = decode(html.match(/<section class="faq[^"]*"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '');
      for (const item of faq.mainEntity) {
        assert.equal(item['@type'], 'Question');
        assert.ok(item.acceptedAnswer?.text, file + ' FAQ answer missing');
        assert.ok(visible.includes(item.name), file + ' FAQ question not visible: ' + item.name);
        assert.ok(visible.includes(item.acceptedAnswer.text), file + ' FAQ answer not visible: ' + item.name);
      }
    }
  }
});
