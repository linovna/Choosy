import { addPerch, maybeSurprise, QUIET } from "@/lib/surprises";

/** A place on the page, at this distance from the top of a window 768 px high. */
function perchAt(top: number) {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => new DOMRect(0, top, 200, 28);
  const come = vi.fn();
  return { come, remove: addPerch({ element, come }) };
}

describe("surprises", () => {
  let start = Date.now();
  let luck: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.useFakeTimers();
    // Each test starts long after the visits of the one before.
    vi.setSystemTime((start += 10 * QUIET));
    luck = vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  const draw = () => {
    const cancel = maybeSurprise(0.1, 500);
    vi.advanceTimersByTime(500);
    return cancel;
  };

  it("luck decides, and a page that closes cancels it", () => {
    const { come, remove } = perchAt(300);
    luck.mockReturnValue(0.1);
    draw();
    luck.mockReturnValue(0);
    maybeSurprise(0.1, 500)();
    vi.advanceTimersByTime(500);
    expect(come).not.toHaveBeenCalled();
    draw();
    expect(come).toHaveBeenCalledOnce();
    remove();
  });

  it("two visits never follow each other closely", () => {
    const { come, remove } = perchAt(300);
    draw();
    draw();
    expect(come).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(QUIET);
    draw();
    expect(come).toHaveBeenCalledTimes(2);
    remove();
  });

  it("nor after the app is loaded again", async () => {
    const { come, remove } = perchAt(300);
    draw();
    remove();
    vi.resetModules();
    const again = await import("@/lib/surprises");
    const later = vi.fn();
    const element = document.createElement("div");
    element.getBoundingClientRect = () => new DOMRect(0, 300, 200, 28);
    again.addPerch({ element, come: later });
    again.maybeSurprise(1, 0);
    vi.advanceTimersByTime(1);
    expect(come).toHaveBeenCalledOnce();
    expect(later).not.toHaveBeenCalled();
    vi.advanceTimersByTime(QUIET);
    again.maybeSurprise(1, 0);
    vi.advanceTimersByTime(1);
    expect(later).toHaveBeenCalledOnce();
  });

  it("only where it can be seen: on the screen, and not behind a dialog", () => {
    const above = perchAt(-40);
    const below = perchAt(2000);
    const seen = perchAt(300);
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    draw();
    expect(seen.come).not.toHaveBeenCalled();
    dialog.remove();
    draw();
    expect(seen.come).toHaveBeenCalledOnce();
    expect(above.come).not.toHaveBeenCalled();
    expect(below.come).not.toHaveBeenCalled();
    for (const perch of [above, below, seen]) perch.remove();
  });
});
