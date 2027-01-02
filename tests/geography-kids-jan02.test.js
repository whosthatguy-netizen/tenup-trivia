"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,f),"utf8");
const pages=fs.readdirSync(root).filter(f=>f.endsWith(".html")&&f!=="404.html");
const expected={"kids-trivia-questions.html":50,"ocean-trivia-quiz.html":22,"world-flags-quiz.html":22,"rivers-lakes-waterfalls-trivia-quiz.html":12};

test("January 2 quizzes have the expected sourced questions and matching schema",()=>{
 for(const [f,n] of Object.entries(expected)){
  const s=read(f);
  const qs=[...s.matchAll(/<section class="library-question" data-question data-correct="(\d)">([\s\S]*?)<\/section>/g)];
  assert.equal(qs.length,n,f);
  const graph=[...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1])["@graph"]||[]);
  const quiz=graph.find(x=>x["@type"]==="Quiz");
  assert.ok(quiz,f+" quiz schema");
  assert.equal(quiz.hasPart.length,n,f+" schema count");
  qs.forEach((q,i)=>{
   assert.match(q[2],new RegExp("<h2>"+(i+1)+"\\. "),f);
   const correct=q[2].match(new RegExp('<button type="button" data-choice="'+q[1]+'">([\\s\\S]*?)<\\/button>'));
   assert.ok(correct,f);
   const decode=x=>x.replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&");
   assert.equal(decode(correct[1]),quiz.hasPart[i].acceptedAnswer.text,f+" answer "+(i+1));
  });
  assert.ok(read("pages-sitemap.xml").includes("<loc>https://www.tenuptrivia.com/"+f.slice(0,-5)+"</loc>"),f);
 }
 const key=read("kids-trivia-questions.html").match(/<ol class="answer-key">([\s\S]*?)<\/ol>/);
 assert.equal((key[1].match(/<li>/g)||[]).length,50);
});

test("geography collection links to its quizzes and is discoverable",()=>{
 const hub=read("geography-trivia-hub.html");
 assert.match(hub,/index, follow, max-image-preview:large/);
 assert.ok(hub.includes('<link rel="canonical" href="https://www.tenuptrivia.com/geography-trivia-hub">'));
 const graph=[...hub.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1])["@graph"]||[]);
 const collection=graph.find(x=>x["@type"]==="CollectionPage");
 let total=0;
 for(const item of collection.mainEntity.itemListElement){
  const route=new URL(item.url).pathname;
  assert.ok(hub.includes('href="'+route+'"'),route);
  const s=read(route.slice(1)+".html");
  assert.ok(s.includes('href="/geography-trivia-hub"'),route+" links back");
  total+=(s.match(/<section\b[^>]*\bdata-question\b/g)||[]).length;
 }
 assert.ok(hub.includes("<dd>"+total+"</dd>"));
 for(const route of ["/geography-trivia-hub","/rivers-lakes-waterfalls-trivia-quiz"]){
  const inbound=pages.filter(f=>f!==route.slice(1)+".html"&&read(f).includes('href="'+route+'"'));
  assert.ok(inbound.length>=3,route+" inbound: "+inbound.join(","));
  assert.ok(read("pages-sitemap.xml").includes("<loc>https://www.tenuptrivia.com"+route+"</loc>"));
 }
});
