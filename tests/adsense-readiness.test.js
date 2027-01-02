'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('privacy notice describes the live AdSense setup and links ad choice controls', () => {
  const privacy = read('privacy.html');
  assert.doesNotMatch(privacy, /does not currently display ads/i);
  assert.match(privacy, /Google AdSense/);
  assert.match(privacy, /href="https:\/\/adssettings\.google\.com\/"/);
  assert.match(privacy, /aboutads\.info\/choices/);
});

test('trivia study guide is substantial, linked site-wide and listed in the sitemap', () => {
  const guide = read('trivia-study-guide.html');
  const main = guide.match(/<main[^>]*>([\s\S]*)<\/main>/)[1].replace(/<[^>]+>/g, ' ');
  assert.ok((main.match(/[A-Za-z0-9]+/g) || []).length >= 1200, 'study guide word count');
  for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'trivia-study-guide.html')) {
    assert.ok(read(file).includes('href="/trivia-study-guide"'), file + ' missing study guide link');
  }
  assert.match(read('pages-sitemap.xml'), /<loc>https:\/\/www\.tenuptrivia\.com\/trivia-study-guide<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});
