"use strict";
document.addEventListener("DOMContentLoaded",()=>{
 const all=[...document.querySelectorAll("[data-question]")], score=document.querySelector("[data-quiz-score]");
 if(!all.length||!score)return;
 const result=document.createElement("section");result.className="library-question";result.hidden=true;
 const heading=document.createElement("h2"),message=document.createElement("p"),retry=document.createElement("button"),daily=document.createElement("a");
 heading.tabIndex=-1;retry.type="button";retry.textContent="Try again";retry.className="seo-cta";daily.href="/";daily.textContent="Play today's Daily Ten";daily.className="seo-cta";
 result.append(heading,message,retry,document.createTextNode(" "),daily);all[all.length-1].after(result);
 function render(){const done=all.filter(q=>q.dataset.answered),wins=done.filter(q=>q.dataset.won==="yes").length;score.textContent=wins+" correct · "+done.length+"/"+all.length+" answered";if(done.length===all.length){heading.textContent="Round complete: "+wins+"/"+all.length;message.textContent=wins===all.length?"Perfect score! Explore another topic or try the daily challenge.":"Review the explanations above and try again whenever you like.";result.hidden=false;heading.focus();}}
 retry.addEventListener("click",()=>{all.forEach(q=>{delete q.dataset.answered;delete q.dataset.won;q.querySelectorAll("[data-choice]").forEach(b=>{b.disabled=false;b.classList.remove("library-correct","library-wrong");});q.querySelector("[data-feedback]").textContent="";q.querySelector("details").open=false;});result.hidden=true;render();all[0].querySelector("[data-choice]").focus();});
 document.addEventListener("click",e=>{const b=e.target.closest("[data-choice]");if(!b)return;const q=b.closest("[data-question]");if(!q||q.dataset.answered)return;q.dataset.answered="yes";const ok=b.dataset.choice===q.dataset.correct;q.dataset.won=ok?"yes":"no";q.querySelectorAll("[data-choice]").forEach(x=>{x.disabled=true;if(x.dataset.choice===q.dataset.correct)x.classList.add("library-correct");else if(x===b)x.classList.add("library-wrong");});q.querySelector("[data-feedback]").textContent=ok?"Correct!":"Not quite. Review the explanation below.";q.querySelector("details").open=true;render();if(result.hidden){const next=all.find(x=>!x.dataset.answered);if(next)next.querySelector("[data-choice]").focus();}});
 render();
});
