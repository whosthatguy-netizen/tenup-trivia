const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const pages = fs.readdirSync(root).filter(p=>p.endsWith('.html'));
test('quiz pages have unique titles, canonical URLs and descriptions',()=>{
 const titles=new Set(),canonicals=new Set();
 for(const file of pages){const html=read(file);const title=html.match(/<title>([^<]+)<\/title>/i)?.[1];const canonical=html.match(/rel="canonical" href="([^"]+)"/i)?.[1];assert.ok(title,file+' missing title');assert.ok(canonical,file+' missing canonical');assert.ok(/name="description" content="[^"]+"/i.test(html),file+' missing description');assert.ok(!titles.has(title),file+' duplicate title');assert.ok(!canonicals.has(canonical),file+' duplicate canonical');titles.add(title);canonicals.add(canonical);}
});
test('bonus quiz questions have four distinct choices, matching answer and source',()=>{
 for(const file of pages){const html=read(file);for(const q of html.matchAll(/<section\b[^>]*data-question\b[^>]*data-correct="([0-3])"[^>]*>([\s\S]*?)<\/section>/g)){const opts=[...q[2].matchAll(/data-choice="([0-3])"[^>]*>([^<]+)<\/button>/g)];assert.equal(opts.length,4,file);assert.equal(new Set(opts.map(x=>x[1])).size,4,file);assert.equal(new Set(opts.map(x=>x[2].trim().toLowerCase())).size,4,file);assert.equal(q[2].match(/<strong>([^<]+)<\/strong>/)?.[1],opts.find(x=>x[1]===q[1])[2],file+' answer mismatch');assert.match(q[2],/href="https:\/\//,file+' missing reference');}}
});
test('sitemap URLs resolve to static pages',()=>{for(const m of read('sitemap.xml').matchAll(/<loc>https:\/\/www\.tenuptrivia\.com\/([^<]*)<\/loc>/g)){assert.ok(fs.existsSync(path.join(root,m[1]?m[1]+'.html':'index.html')),m[0]);}});
