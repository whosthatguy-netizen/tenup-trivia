const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const pages = fs.readdirSync(root).filter(p=>p.endsWith('.html')&&p!=='404.html');
test('quiz pages have unique titles, canonical URLs and descriptions',()=>{
 const titles=new Set(),canonicals=new Set();
 for(const file of pages){const html=read(file);const title=html.match(/<title>([^<]+)<\/title>/i)?.[1];const canonical=html.match(/rel="canonical" href="([^"]+)"/i)?.[1];assert.ok(title,file+' missing title');assert.ok(canonical,file+' missing canonical');assert.ok(/name="description" content="[^"]+"/i.test(html),file+' missing description');assert.ok(!titles.has(title),file+' duplicate title');assert.ok(!canonicals.has(canonical),file+' duplicate canonical');titles.add(title);canonicals.add(canonical);}
});
test('bonus quiz questions have four distinct choices, matching answer and source',()=>{
 for(const file of pages){const html=read(file);for(const q of html.matchAll(/<section\b[^>]*data-question\b[^>]*data-correct="([0-3])"[^>]*>([\s\S]*?)<\/section>/g)){const opts=[...q[2].matchAll(/data-choice="([0-3])"[^>]*>([^<]+)<\/button>/g)];assert.equal(opts.length,4,file);assert.equal(new Set(opts.map(x=>x[1])).size,4,file);assert.equal(new Set(opts.map(x=>x[2].trim().toLowerCase())).size,4,file);assert.equal(q[2].match(/<strong>([^<]+)<\/strong>/)?.[1],opts.find(x=>x[1]===q[1])[2],file+' answer mismatch');assert.match(q[2],/href="https:\/\//,file+' missing reference');}}
});
test('sitemap URLs resolve to static pages',()=>{for(const m of read('pages-sitemap.xml').matchAll(/<loc>https:\/\/www\.tenuptrivia\.com\/([^<]*)<\/loc>/g)){assert.ok(fs.existsSync(path.join(root,m[1]?m[1]+'.html':'index.html')),m[0]);}});

test('each bonus round has its intended number of questions and no repeated prompts',()=>{
 const expectedLengths=require('./fixtures/quiz-lengths.json');
 const seen=new Map();
 let rounds=0,expectedTotal=0;
 for(const file of pages){
  const html=read(file);
  if(!html.includes('data-quiz-score'))continue;
  rounds++;
  const sections=[...html.matchAll(/<section\b[^>]*\bdata-question\b[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length,expectedLengths[file]||10,file+' question count');
  expectedTotal+=expectedLengths[file]||10;
  for(const [i,q] of sections.entries()){
   const heading=q[1].match(/<h2>([^<]+)<\/h2>/)?.[1];
   assert.ok(heading,file+' missing question heading');
   assert.ok(heading.startsWith((i+1)+'. '),file+' question order');
   const key=heading.replace(/^\d+\.\s*/,'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
   assert.ok(!seen.has(key),file+' repeats '+seen.get(key)+': '+heading);
   seen.set(key,file);
   assert.match(q[0],/data-correct="[0-3]"/,file+' missing answer index');
   assert.equal([...q[0].matchAll(/data-choice="[0-3]"/g)].length,4,file+' missing choices');
   assert.match(q[0],/<details\b/,file+' missing explanation');
  }
 }
 assert.ok(rounds>=12,'Existing twelve bonus rounds must not disappear');
 assert.equal(seen.size,expectedTotal,'Every bonus question must be counted');
});
test('internal static navigation resolves',()=>{
 for(const file of pages){
  for(const m of read(file).matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)){
   const route=m[1];
   if(route==='/archive')continue; // served by api/archive.js via vercel.json rewrites
   if(route.startsWith('//')||route.startsWith('/api/'))continue;
   const target=route==='/'?'index.html':route.slice(1);
   assert.ok(fs.existsSync(path.join(root,target))||fs.existsSync(path.join(root,target+'.html')),file+' broken link '+route);
  }
 }
});
