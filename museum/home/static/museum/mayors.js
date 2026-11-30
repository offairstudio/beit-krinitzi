export function setupMayors(section) {
  if (!section) return;
  const art = section.querySelector(".mayors-art");
  const light = section.querySelector(".mayors-focus");
  const label = section.querySelector(".person-label");
  const name = label.querySelector("b");
  const term = label.querySelector("small");
  const people = [...art.querySelectorAll(".person")];
  let hovered, focused, selected, active, leaveTimer;

  function alignLabel() {
    if (!active) return;
    const frame = section.getBoundingClientRect();
    const person = active.getBoundingClientRect();
    const gutter = 10 + label.offsetWidth / 2;
    const centre = person.left + person.width / 2 - frame.left;
    const x = Math.max(gutter, Math.min(frame.width - gutter, centre));
    const y = Math.max(label.offsetHeight + 8, person.top - frame.top - 9);
    label.style.setProperty("--label-x", x + "px");
    label.style.setProperty("--label-y", y + "px");
  }

  function render() {
    const target = hovered || focused || selected;
    if (target === active) return;
    label.toggleAttribute("data-travel", Boolean(active && target));
    light.toggleAttribute("data-travel", Boolean(active && target));
    active = target;
    label.toggleAttribute("data-open", Boolean(target));
    light.toggleAttribute("data-open", Boolean(target));
    if (!target) return;
    name.textContent = target.dataset.name;
    term.textContent = target.dataset.term;
    light.style.setProperty("--mayor-focus-x", target.style.getPropertyValue("--x"));
    light.style.setProperty("--mayor-focus-y", target.style.getPropertyValue("--y"));
    alignLabel();
  }

  function select(person) {
    selected?.setAttribute("aria-pressed", "false");
    selected = person;
    selected?.setAttribute("aria-pressed", "true");
    render();
  }

  for (const person of people) {
    person.setAttribute("aria-pressed", "false");
    person.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      clearTimeout(leaveTimer);
      hovered = person;
      render();
    });
    person.addEventListener("pointerleave", (event) => {
      if (hovered !== person || event.pointerType === "touch") return;
      // Keep the caption visible while crossing the gap between two targets.
      leaveTimer = setTimeout(() => {
        hovered = null;
        render();
      }, 85);
    });
    person.addEventListener("focus", () => {
      if (!person.matches(":focus-visible")) return;
      focused = person;
      render();
    });
    person.addEventListener("blur", () => {
      if (focused !== person) return;
      focused = null;
      queueMicrotask(render);
    });
    person.addEventListener("click", () => {
      const closing = selected === person;
      if (closing) {
        hovered = null;
        focused = null;
      }
      select(closing ? null : person);
    });
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".person")) select(null);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !active) return;
    clearTimeout(leaveTimer);
    hovered = null;
    focused = null;
    select(null);
  });
  const resize = new ResizeObserver(alignLabel);
  resize.observe(art);
  resize.observe(label);
}
