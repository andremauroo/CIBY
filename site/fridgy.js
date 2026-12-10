(() => {
  const section = document.querySelector(".fridgy-teaser");
  if (!section) return;
  const stage = section.querySelector(".fridgy-stage");
  const prompt = section.querySelector(".fridgy-prompt");
  const answer = section.querySelector(".fridgy-answer");
  const status = section.querySelector('[role="status"]');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      const inView = Boolean(entry?.isIntersecting && entry.intersectionRatio >= .2);
      if (inView) section.classList.add("has-gradient-motion");
      section.classList.toggle("is-gradient-moving", inView);
    }, { threshold: .2 });
    observer.observe(section);
  }

  const title = section.querySelector("#fridgy-title");
  if (title && !motion.matches && "IntersectionObserver" in window) {
    const greeting = title.textContent;
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    const chars = Array.from(greeting, (letter) => {
      const char = document.createElement("span");
      char.textContent = letter;
      char.className = "is-untyped";
      return char;
    });
    visual.append(...chars);
    title.setAttribute("aria-label", greeting);
    title.replaceChildren(visual);

    const cadence = [1, 1, 2, 1, 2, 1, 1, 2, 1, 2];
    let index = 0;
    const intervals = [108, 68, 131, 91, 60, 120, 74, 140, 65, 91];
    let tick = 0;
    let anchor;
    let typingTimer;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      typingTimer = setTimeout(type, 90);
    });
    function finish() {
      observer.disconnect();
      clearTimeout(typingTimer);
      title.textContent = greeting;
      title.removeAttribute("aria-label");
      motion.removeEventListener?.("change", onMotionChange);
    }
    function onMotionChange(event) {
      if (event.matches) finish();
    }
    function type() {
      if (motion.matches) return finish();
      anchor?.classList.remove("is-caret");
      const next = Math.min(chars.length, index + cadence[tick++ % cadence.length]);
      for (; index < next; index++) chars[index].classList.remove("is-untyped");
      anchor = chars[index - 1];
      anchor.classList.add("is-caret");
      if (index === chars.length) {
        anchor.classList.add("is-caret-blinking");
        return;
      }
      typingTimer = setTimeout(type, anchor.textContent === "," ? 380 : intervals[tick % intervals.length]);
    }
    motion.addEventListener?.("change", onMotionChange);
    observer.observe(title);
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
    stage.classList.toggle("is-open", open);
    prompt.setAttribute("aria-expanded", String(open));
    answer.hidden = !open;
    status.textContent = open ? "Esempio simulato: frittata di zucchine. Ti servono anche delle uova ed è pronta in 20 minuti." : "";
    if (open) jump();
  }

  prompt.addEventListener("click", toggleAnswer);
  prompt.hidden = false;
})();
