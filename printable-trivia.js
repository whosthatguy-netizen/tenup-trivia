"use strict";
(() => {
  let saved = null;
  const details = () => [...document.querySelectorAll(".printable-key details")];
  const openKeys = (open) => {
    if (!saved) saved = details().map(d => d.open);
    details().forEach(d => { d.open = open; });
  };
  document.querySelectorAll("[data-print-pack]").forEach(button => {
    button.addEventListener("click", () => {
      document.body.dataset.printPack = button.dataset.printPack;
      document.body.dataset.printContent = button.dataset.printContent;
      openKeys(button.dataset.printContent !== "questions");
      window.print();
    });
  });
  window.addEventListener("beforeprint", () => {
    const content = document.body.dataset.printContent || "both";
    openKeys(content !== "questions");
  });
  window.addEventListener("afterprint", () => {
    if (saved) details().forEach((d, i) => { d.open = saved[i]; });
    saved = null;
    delete document.body.dataset.printPack;
    delete document.body.dataset.printContent;
  });
})();
