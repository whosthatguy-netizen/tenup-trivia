"use strict";
// Host / Print Mode for the 25-question trivia hubs: reveal or hide every answer at once,
// and print an ad-free host sheet (with answers) or a questions-only sheet.
document.addEventListener("DOMContentLoaded", () => {
  const tools = document.querySelector(".host-tools");
  if (!tools) return;
  const answers = () => [...document.querySelectorAll("main details")];
  const toggle = tools.querySelector("[data-host-toggle]");
  const status = tools.querySelector("[data-host-status]");
  const sync = () => {
    const all = answers();
    const open = all.length > 0 && all.every((d) => d.open);
    toggle.setAttribute("aria-pressed", String(open));
    toggle.textContent = open ? "Hide all answers" : "Show all answers";
  };
  toggle.addEventListener("click", () => {
    const show = toggle.getAttribute("aria-pressed") !== "true";
    answers().forEach((d) => { d.open = show; });
    sync();
    if (status) status.textContent = show ? "All answers are now visible." : "All answers are now hidden.";
  });
  document.querySelectorAll("main details").forEach((d) => d.addEventListener("toggle", sync));
  let saved = null;
  tools.querySelectorAll("[data-print-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.printMode;
      saved = answers().map((d) => d.open);
      answers().forEach((d) => { d.open = mode === "host"; });
      document.body.dataset.printMode = mode;
      window.print();
    });
  });
  window.addEventListener("afterprint", () => {
    if (saved) answers().forEach((d, i) => { d.open = saved[i]; });
    saved = null;
    delete document.body.dataset.printMode;
    sync();
  });
  sync();
});
