(() => {
  const section = document.querySelector(".fridgy-teaser");
  if (!section) return;
  const stage = section.querySelector(".fridgy-stage");
  const prompt = section.querySelector(".fridgy-prompt");
  const answer = section.querySelector(".fridgy-answer");
  const status = section.querySelector('[role="status"]');
  const hover = matchMedia("(hover: hover) and (pointer: fine)");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;

  if (!motion.matches && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || entry.intersectionRatio < .2) return;
      observer.disconnect();
      if (!motion.matches) section.classList.add("is-gradient-moving");
    }, { threshold: .2 });
    observer.observe(section);
    section.addEventListener("animationend", (event) => {
      if (event.target === section && event.animationName === "fridgy-gradient-drift") {
        section.classList.remove("is-gradient-moving");
      }
    });
    motion.addEventListener("change", (event) => {
      if (event.matches) {
        observer.disconnect();
        section.classList.remove("is-gradient-moving");
      }
    });
  }

  function jump() {
    if (motion.matches) return;
    clearTimeout(timer);
    stage.classList.remove("is-jumping");
    void stage.offsetWidth;
    stage.classList.add("is-jumping");
    timer = setTimeout(() => stage.classList.remove("is-jumping"), 470);
  }

  function toggleAnswer() {
    const open = answer.hidden;
    stage.classList.remove("is-hovered");
    for (const control of [stage, prompt]) control.setAttribute("aria-expanded", String(open));
    answer.hidden = !open;
    status.textContent = open ? "Esempio simulato: frittata di zucchine. Ti servono anche delle uova ed è pronta in 20 minuti." : "";
    if (open) jump();
  }

  stage.addEventListener("pointerenter", (event) => {
    if (!hover.matches || event.pointerType !== "mouse" || !answer.hidden) return;
    stage.classList.add("is-hovered");
    jump();
  });
  stage.addEventListener("pointerleave", () => stage.classList.remove("is-hovered"));
  stage.addEventListener("click", toggleAnswer);
  prompt.addEventListener("click", toggleAnswer);
  stage.hidden = prompt.hidden = false;
})();
