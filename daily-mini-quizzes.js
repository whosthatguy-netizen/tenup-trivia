"use strict";
(() => {
  const root = document.querySelector("[data-mini-root]");
  if (!root) return;
  const rounds = [...root.querySelectorAll("[data-mini-round]")];
  const picker = root.querySelector("[data-mini-picker]");
  const select = root.querySelector("#mini-select");
  const label = root.querySelector("[data-mini-today]");
  if (!rounds.length || !picker || !select || !label) return;

  // Four-week rotation starting Monday, December 28, 2026, using Eastern Time.
  function roundIndex(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(date);
    const get = type => Number(parts.find(p => p.type === type).value);
    const day = Date.UTC(get("year"), get("month") - 1, get("day"));
    const start = Date.UTC(2026, 11, 28);
    const diff = Math.round((day - start) / 86400000);
    return ((diff % rounds.length) + rounds.length) % rounds.length;
  }

  function show(index) {
    rounds.forEach((round, i) => {
      round.hidden = i !== index;
      if (i === index) round.open = true;
    });
    select.value = String(index);
  }

  const today = roundIndex(new Date());
  label.textContent = "Today's mini-quiz: " + rounds[today].dataset.miniTitle + ". A new themed round starts each day at midnight Eastern Time.";
  label.hidden = false;
  picker.hidden = false;
  select.addEventListener("change", () => show(Number(select.value)));

  rounds.forEach(round => {
    const questions = [...round.querySelectorAll("[data-mini-question]")];
    const score = round.querySelector("[data-mini-score]");
    questions.forEach(q => {
      const buttons = [...q.querySelectorAll("[data-mini-choice]")];
      buttons.forEach(button => {
        button.addEventListener("click", () => {
          if (q.dataset.done) return;
          q.dataset.done = "yes";
          const ok = button.dataset.miniChoice === q.dataset.miniAnswer;
          q.dataset.ok = ok ? "yes" : "no";
          buttons.forEach(b => {
            b.disabled = true;
            if (b.dataset.miniChoice === q.dataset.miniAnswer) b.classList.add("library-correct");
            else if (b === button) b.classList.add("library-wrong");
          });
          q.querySelector("[data-feedback]").textContent = ok ? "Correct!" : "Not quite. Review the explanation below.";
          q.querySelector("details").open = true;
          const done = questions.filter(x => x.dataset.done);
          const wins = done.filter(x => x.dataset.ok === "yes").length;
          score.textContent = wins + " correct · " + done.length + "/" + questions.length + " answered" +
            (done.length === questions.length ? " · Mini-quiz complete. Follow the links below to play a full quiz." : "");
        });
      });
    });
  });

  show(today);
  const hash = location.hash.slice(1);
  const linked = rounds.findIndex(r => r.id === hash);
  if (linked >= 0) show(linked);
})();
