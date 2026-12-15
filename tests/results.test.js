const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8");
const context = vm.createContext({document:{querySelector:()=>null},window:{location:{origin:"https://tenup.example",pathname:"/"}},URL,Intl,Date,localStorage:{getItem:()=>null}});
vm.runInContext(source.replace(/initialise\(\);\s*$/,""),context);
test("share text includes score, two rows, and no answers",()=>{const result=vm.runInContext('QUESTION_BY_ID.set("q",{answer:1}); sharePayload({mode:"daily",date:"2026-12-09",score:8,questionIds:Array(10).fill("q"),answers:[1,1,1,1,0,1,1,1,0,1]})',context); assert.match(result,/8\/10/);assert.match(result,/🟩🟩🟩🟩🟥\n🟩🟩🟩🟥🟩/);const link=new URL(result.split("\n").at(-1)); assert.equal(link.origin,"https://www.tenuptrivia.com"); assert.equal(link.pathname,"/"); assert.equal(link.searchParams.get("utm_source"),"player_share"); assert.equal(link.searchParams.get("utm_medium"),"referral"); assert.equal(link.searchParams.get("utm_campaign"),"daily_results");});
test("removed controls stay removed",()=>{assert.doesNotMatch(source,/data-action="(?:download-card|play-again)"/);assert.match(source,/data-action="copy-results"/);});
test("missing question cache does not crash share text",()=>{assert.doesNotThrow(()=>vm.runInContext('sharePayload({mode:"practice",score:0,questionIds:["missing"],answers:[0]})',context));});

test("same question in different sessions has isolated answer state",()=>{assert.deepEqual(Array.from(vm.runInContext('normalizeQuestion({id:"shared",options:["a","b","c","d"]},{correctIndex:1},"daily:a"); normalizeQuestion({id:"shared",options:["b","a","c","d"]},{correctIndex:0},"practice:b"); [QUESTION_BY_ID.get("daily:a:shared").answer,QUESTION_BY_ID.get("practice:b:shared").answer]',context)),[1,0]);});
