document.querySelectorAll(".pack-tools button[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    document.body.dataset.printMode = button.dataset.mode;
    window.print();
  });
});
window.addEventListener("afterprint", () => { delete document.body.dataset.printMode; });
