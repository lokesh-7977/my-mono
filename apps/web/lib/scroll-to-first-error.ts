/** Bring the first field with a problem into view and put the cursor in it: fields mark it with aria-invalid on the control. */
export function scrollToFirstError(root: HTMLElement | null) {
  // The messages render just after validation, so wait for them.
  setTimeout(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const field = root?.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    field?.focus({ preventScroll: true });
  }, 100);
}
