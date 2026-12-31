"use strict";
(() => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", day: "numeric", month: "long" }).formatToParts(new Date());
  const day = Number(parts.find(p => p.type === "day").value);
  const month = parts.find(p => p.type === "month").value;
  const card = document.getElementById("day-" + day);
  const slot = document.querySelector("[data-qotd-today]");
  if (!card || !slot) return;
  card.classList.add("is-today");
  const clone = card.cloneNode(true);
  clone.removeAttribute("id");
  const heading = clone.querySelector("h3");
  if (heading) heading.textContent = heading.textContent.replace(/^Day \d+: /, "");
  slot.querySelector("[data-qotd-label]").textContent = "Today's question, " + month + " " + day;
  slot.querySelector("[data-qotd-body]").replaceChildren(clone);
  slot.hidden = false;
})();
