import { blurPage } from "@/lib/page-blur";

describe("the page behind a window", () => {
  afterEach(() => void (document.body.innerHTML = ""));

  it("holds what sticks or scrolls where it is, then gives it back", () => {
    document.body.innerHTML = `<div id="root"><aside class="sticky" style="position: sticky; top: 0px"></aside><ul class="overflow-y-auto" style="overflow: auto"></ul></div><div></div>`;
    const root = document.getElementById("root")!;
    const [aside, list] = [root.querySelector("aside")!, root.querySelector("ul")!];
    // Scrolled by 300 pixels: without sticking, the bar would be above the screen.
    aside.getBoundingClientRect = () => ({ left: 0, top: aside.style.position === "sticky" ? 0 : -300 }) as DOMRect;
    const restore = blurPage(document.body.lastElementChild as HTMLElement)!;
    expect(root).toHaveAttribute("data-page-blur");
    expect(aside).toHaveStyle({ position: "relative", top: "300px" });
    expect(list).toHaveStyle({ overflow: "hidden" });
    restore();
    expect(root).not.toHaveAttribute("data-page-blur");
    expect(aside).toHaveStyle({ position: "sticky", top: "0px" });
    expect(aside.style.left).toBe("");
    expect(list).toHaveStyle({ overflow: "auto" });
  });
});
