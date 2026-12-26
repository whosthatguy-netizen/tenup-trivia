'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const publisher = '4528292128115826';
const scriptUrl = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-${publisher}`;
const pages = fs.readdirSync(root).filter((file) => file.endsWith('.html') && file !== '404.html');

test('every page loads AdSense exactly once in its head, asynchronously and anonymously', () => {
  assert.ok(pages.length > 0);
  for (const file of pages) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]*adsbygoogle\.js[^" ]*)"[^>]*><\/script>/g)];
    assert.equal(scripts.length, 1, file + ' AdSense script count');
    const [tag, src] = scripts[0];
    assert.equal(src, scriptUrl, file + ' publisher URL');
    assert.match(tag, /\sasync(?:\s|>)/, file + ' async loading');
    assert.match(tag, /\scrossorigin="anonymous"/, file + ' cross-origin mode');
    const headStart = html.indexOf('<head>');
    const headEnd = html.indexOf('</head>');
    assert.ok(scripts[0].index > headStart && scripts[0].index + tag.length <= headEnd, file + ' script in head');
  }
});

test('ads.txt authorizes the same Google publisher', () => {
  const ads = fs.readFileSync(path.join(root, 'ads.txt'), 'utf8');
  assert.ok(ads.split(/\r?\n/).includes(`google.com, pub-${publisher}, DIRECT, f08c47fec0942fa0`));
});
