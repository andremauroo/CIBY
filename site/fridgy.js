(() => {
  const button = document.querySelector(".fridgy-stage");
  if (!button) return;
  const hover = matchMedia("(hover: hover) and (pointer: fine)");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;
  function jump() {
    if (motion.matches) return;
    clearTimeout(timer);
    button.classList.remove("is-jumping");
    void button.offsetWidth;
    button.classList.add("is-jumping");
    timer = setTimeout(() => button.classList.remove("is-jumping"), 470);
  }
  button.addEventListener("pointerenter", (event) => {
    if (!hover.matches || event.pointerType !== "mouse") return;
    button.classList.add("is-hovered");
    if (button.getAttribute("aria-pressed") !== "true") jump();
  });
  button.addEventListener("pointerleave", () => button.classList.remove("is-hovered"));
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(open));
    if (open) jump();
    else button.classList.remove("is-hovered");
  });
  button.hidden = false;
})();
