'use strict';
// The custom 404 page should help visitors navigate on, stay out of the index and carry no ads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('custom 404 page is noindex, has no AdSense, and links back into the site', () => {
  const html = read('404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /adsbygoogle/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  const footer = html.match(/<footer class="seo-footer">([\s\S]*?)<\/footer>/)?.[1] || '';
  for (const href of ['/', '/trivia', '/about', '/contact', '/privacy', '/terms']) assert.ok(footer.includes('href="' + href + '"'), '404 footer missing ' + href);
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
    const r = m[1];
    if (r === '/' || r === '/archive') continue;
    const target = r.slice(1);
    assert.ok(fs.existsSync(path.join(root, target)) || fs.existsSync(path.join(root, target + '.html')), '404 broken link ' + r);
  }
  assert.doesNotMatch(read('pages-sitemap.xml'), /tenuptrivia\.com\/404/);
});

test('every bonus quiz and hub explanation is a learning paragraph of at least two sentences', () => {
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
  let checked = 0;
  for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
    for (const d of read(file).matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)) {
      let text = decode(d[1].replace(/<[^>]+>/g, ' ')).replace(/Answer and explanation|Answer and interesting fact|Reveal answer|Read the source|\bSource\b/g, ' ');
      text = text.replace(/^\s*.*?—/s, '').replace(/\s+/g, ' ').trim();
      const sentences = text.split(/(?<=[.!?])[\s”"]+/).filter((s) => s.trim().length > 3);
      assert.ok(sentences.length >= 2, file + ' has a one-sentence explanation: ' + text.slice(0, 120));
      checked++;
    }
  }
  assert.ok(checked >= 600, 'expected to check every explanation, got ' + checked);
});
