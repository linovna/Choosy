/**
 * To give as the `ref` of what covers the page behind a window.
 * The page is blurred itself, and not through a `backdrop-filter` on what covers it. The browser then
 * paints the blur once and keeps it, instead of computing it again each time something moves in front of it, like the eyes.
 *
 * That only holds while no part of the page has a layer of its own. What sticks to the screen or scrolls has one: it is held
 * here where it is. The styles of `data-page-blur`, in index.css, do the rest. The page does not scroll meanwhile.
 * To check after a change: "Layers" in the developer tools of Chrome must show nothing inside `#root`.
 */
export function blurPage(backdrop: HTMLElement | null) {
  const root = document.getElementById("root");
  if (!backdrop || !root) return;
  const parts = [...root.querySelectorAll<HTMLElement>("[class*='sticky'], [class*='overflow-']")].map((element) => ({
    element,
    style: getComputedStyle(element),
    seen: element.getBoundingClientRect(),
    before: element.style.cssText,
  }));
  const stuck = parts.filter(({ style }) => style.position === "sticky");
  // Not scrolled by hand any more, they keep their place.
  const scrolled = parts.filter(({ style }) => /auto|scroll/.test(style.overflow));
  for (const { element } of scrolled) element.style.overflow = "hidden";
  for (const { element } of stuck) {
    element.style.position = "relative";
    element.style.inset = "auto";
  }
  const moved = stuck.map(({ element, seen }) => {
    const now = element.getBoundingClientRect();
    return [seen.left - now.left, seen.top - now.top] as const;
  });
  stuck.forEach(({ element }, i) => {
    element.style.left = `${moved[i]![0]}px`;
    element.style.top = `${moved[i]![1]}px`;
  });
  root.dataset.pageBlur = "";
  return () => {
    delete root.dataset.pageBlur;
    for (const { element, before } of parts) element.style.cssText = before;
  };
}
