import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useEffect, useState } from "react";
import { TooltipBubble } from "@/components/ui/tooltip";

const DELAY = 300;
/** After one closes, the next opens without waiting: one reads along a list. */
const STILL_READING = 400;

interface Tip {
  text: string;
  anchor: { getBoundingClientRect: () => DOMRect; contextElement: Element };
}

/**
 * The tooltips written as `data-tip="…"` on any element, instead of `title`, whose bubble belongs to the browser. One
 * bubble for the whole page: a list of hundreds of tracks costs nothing more. For the mouse and the keyboard focus.
 *
 * A tip that only repeats what its element shows, as for a title, waits until that text is cut.
 */
export function Tips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current: Element | null = null;
    let shown = false;
    let closedAt = -Infinity;
    let timer: number | undefined;

    const close = () => {
      clearTimeout(timer);
      if (shown) closedAt = performance.now();
      shown = false;
      setOpen(false);
    };
    const point = (target: EventTarget | null) => {
      const element = target instanceof Element ? target.closest("[data-tip]") : null;
      if (element === current) return;
      const wait = shown || performance.now() - closedAt < STILL_READING ? 0 : DELAY;
      close();
      current = element;
      if (!element) return;
      timer = window.setTimeout(() => {
        const text = element.getAttribute("data-tip");
        if (!text || !element.isConnected || isWhole(element, text)) return;
        shown = true;
        setTip({ text, anchor: { getBoundingClientRect: () => boxOf(element), contextElement: element } });
        setOpen(true);
      }, wait);
    };

    const over = (event: PointerEvent) => event.pointerType === "mouse" && point(event.target);
    const left = (event: PointerEvent) => event.relatedTarget === null && point(null);
    const focused = (event: FocusEvent) => {
      const target = event.target as Element;
      // A menu gives the focus back when it closes: not a question about its button.
      if (target.matches(":focus-visible") && !target.hasAttribute("aria-haspopup")) point(target);
    };
    const blurred = () => point(null);
    const escaped = (event: KeyboardEvent) => event.key === "Escape" && close();

    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", left);
    document.addEventListener("focusin", focused);
    document.addEventListener("focusout", blurred);
    document.addEventListener("keydown", escaped);
    // Pressed, it has been understood; scrolled, it is no longer under the pointer.
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("scroll", close, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", left);
      document.removeEventListener("focusin", focused);
      document.removeEventListener("focusout", blurred);
      document.removeEventListener("keydown", escaped);
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("scroll", close, true);
    };
  }, []);

  return (
    <TooltipPrimitive.Root open={open}>
      {tip && <TooltipBubble anchor={tip.anchor}>{tip.text}</TooltipBubble>}
    </TooltipPrimitive.Root>
  );
}

/** A link in a line of text has no width of its own: what cuts it is the block around it. */
function blockOf(element: Element): Element {
  return getComputedStyle(element).display === "inline" && element.parentElement ? blockOf(element.parentElement) : element;
}

/** Whether the element already shows this text entirely. A text for screen readers only is cut, so it does not count. */
function isWhole(element: Element, text: string) {
  // Its place may come before a title.
  const says = (part: Element) => part.textContent?.trim().endsWith(text) ?? false;
  return [element, ...element.querySelectorAll("*")].some((part) => {
    // The innermost one tells whether it is cut.
    if (!says(part) || [...part.children].some(says)) return false;
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = blockOf(part);
    // A line of large type is a little taller than its box.
    return scrollWidth <= clientWidth && scrollHeight <= clientHeight * 1.2;
  });
}

/** Its content as it is seen: a short figure may be in a wide cell, and a long title goes on past its edge. */
function boxOf(element: Element) {
  const box = blockOf(element).getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(element);
  const content = range.getBoundingClientRect();
  const left = Math.max(box.left, content.left);
  const right = Math.min(box.right, content.right);
  return right > left ? new DOMRect(left, box.top, right - left, box.height) : box;
}
