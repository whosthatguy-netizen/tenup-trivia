"use strict";
document.addEventListener("DOMContentLoaded",()=>{
 const all=[...document.querySelectorAll("[data-question]")], score=document.querySelector("[data-quiz-score]");
 if(!all.length||!score)return;
 // Spread correct answers across positions. Many stored quizzes put the correct answer in the
 // second slot far too often, so options are reordered deterministically per page. data-choice
 // stays attached to each button, so scoring by data-correct is unchanged.
 const hashSeed=(text)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
 const seededRandom=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
 const shuffle=(items,random)=>{const copy=items.slice();for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;};
 const longRun=(values)=>{let run=1;for(let i=1;i<values.length;i++){run=values[i]===values[i-1]?run+1:1;if(run>=3)return true;}return false;};
 const pageKey=location.pathname.replace(/\/$/,"")||"/";
 const random=seededRandom(hashSeed("library:"+pageKey));
 const base=all.map((_,i)=>i%4);
 let targets=base;
 for(let attempt=0;attempt<50;attempt++){const candidate=shuffle(base,random);if(!longRun(candidate)){targets=candidate;break;}}
 all.forEach((q,qi)=>{
  const box=q.querySelector(".library-options");
  if(!box)return;
  const buttons=[...box.querySelectorAll("[data-choice]")];
  if(buttons.length!==4)return;
  const correct=buttons.find(b=>b.dataset.choice===q.dataset.correct);
  if(!correct)return;
  const others=shuffle(buttons.filter(b=>b!==correct),seededRandom(hashSeed(pageKey+":"+(q.querySelector("h2")?.textContent||qi))));
  const ordered=[];
  let o=0;
  for(let slot=0;slot<4;slot++) ordered.push(slot===targets[qi]?correct:others[o++]);
  ordered.forEach(b=>box.append(b));
 });
 const result=document.createElement("section");result.className="library-question";result.hidden=true;
 const heading=document.createElement("h2"),message=document.createElement("p"),retry=document.createElement("button"),daily=document.createElement("a");
 heading.tabIndex=-1;retry.type="button";retry.textContent="Try again";retry.className="seo-cta";daily.href="/";daily.textContent="Play today's Daily Ten";daily.className="seo-cta";
 const related=document.createElement("nav");related.setAttribute("aria-label","Next trivia games");const relatedHeading=document.createElement("h3");relatedHeading.textContent="Choose your next challenge";related.append(relatedHeading);const seen=new Set();for(const a of document.querySelectorAll("main h2 + ul a, main .explore-grid a")){const href=a.getAttribute("href");if(!href||href===location.pathname||seen.has(href)||seen.size>=3)continue;seen.add(href);const p=document.createElement("p");p.append(a.cloneNode(true));related.append(p);}const browse=document.createElement("a");browse.href="/trivia";browse.textContent="Browse all trivia quizzes";related.append(browse);result.append(heading,message,retry,document.createTextNode(" "),daily,related);all[all.length-1].after(result);
 function render(){const done=all.filter(q=>q.dataset.answered),wins=done.filter(q=>q.dataset.won==="yes").length;score.textContent=wins+" correct · "+done.length+"/"+all.length+" answered";if(done.length===all.length){heading.textContent="Round complete: "+wins+"/"+all.length;message.textContent=wins===all.length?"Perfect score! Explore another topic or try the daily challenge.":"Review the explanations above and try again whenever you like.";result.hidden=false;}}
 retry.addEventListener("click",()=>{all.forEach(q=>{delete q.dataset.answered;delete q.dataset.won;q.querySelectorAll("[data-choice]").forEach(b=>{b.disabled=false;b.classList.remove("library-correct","library-wrong");});q.querySelector("[data-feedback]").textContent="";q.querySelector("details").open=false;});result.hidden=true;render();all[0].querySelector("[data-choice]").focus();});
 document.addEventListener("click",e=>{const b=e.target.closest("[data-choice]");if(!b)return;const q=b.closest("[data-question]");if(!q||q.dataset.answered)return;q.dataset.answered="yes";const ok=b.dataset.choice===q.dataset.correct;q.dataset.won=ok?"yes":"no";q.querySelectorAll("[data-choice]").forEach(x=>{x.disabled=true;if(x.dataset.choice===q.dataset.correct)x.classList.add("library-correct");else if(x===b)x.classList.add("library-wrong");});q.querySelector("[data-feedback]").textContent=ok?"Correct!":"Not quite. Review the explanation below.";const explanation=q.querySelector("details");explanation.open=true;render();explanation.querySelector("summary").focus();});
 render();
});
