import { stepSpring } from "@choosy/shared/spring";
import { CLICK, LIVELY, Mascot, MOODS, NEAR, pickMood, restPose, type EyeParts } from "@choosy/shared/mascot";
import { onPage } from "@/lib/mascot-on-page";

const SVG = "http://www.w3.org/2000/svg";

function eyes(): EyeParts<SVGElement>[] {
  const svg = document.createElementNS(SVG, "svg");
  document.body.append(svg);
  return [0, 100].map((cx) => {
    const make = <K extends "g" | "rect" | "circle" | "path">(tag: K) => svg.appendChild(document.createElementNS(SVG, tag));
    return { cx, cy: 0, group: make("g"), lid: make("rect"), reflection: make("g"), shade: make("path"), deep: make("path"), pupil: make("circle"), glint: make("circle"), spark: make("circle") };
  });
}

const drawn = (parts: EyeParts<SVGElement>[]) =>
  parts.map((eye) => [eye.group, eye.lid, ...(eye.paint ? [] : [eye.pupil])].map((node) => node.outerHTML.replace(/-?\d+\.\d+/g, (n) => (+n).toFixed(2))));

describe("the eyes of the mascot", () => {
  it("a spring reaches its target and stops", () => {
    const spring = { value: 0, target: 1, speed: 0 };
    let steps = 0;
    while (stepSpring(spring, 430, 30, 0.008) && steps < 1000) steps++;
    expect(spring).toEqual({ value: 1, target: 1, speed: 0 });
    expect(steps).toBeLessThan(1000);
  });

  it("at rest, the eye is open and the pupil stays inside it", () => {
    const rest = restPose(40);
    expect(rest.lidHeight).toBe(80);
    expect(Math.hypot(rest.pupil.cx, rest.pupil.cy) + rest.pupil.r).toBeLessThan(40);
  });

  it.each(MOODS)("%s plays to its end and leaves the eyes at rest", async (mood) => {
    vi.useFakeTimers();
    const parts = eyes();
    const mascot = new Mascot(parts, { radius: 40, ...onPage(parts) });
    const before = drawn(parts);
    const played = mascot.play(mood);
    await vi.advanceTimersByTimeAsync(400);
    expect(drawn(parts)).not.toEqual(before);
    await vi.advanceTimersByTimeAsync(15_000);
    await played;
    expect(drawn(parts)).toEqual(before);
    mascot.destroy();
    vi.useRealTimers();
  });

  it("shut eyes open for a mood, and shut again when it ends or is cut", async () => {
    vi.useFakeTimers();
    const parts = eyes();
    const mascot = new Mascot(parts, { radius: 40, ...onPage(parts) });
    const lid = () => (mascot as unknown as { eyes: { springs: { lt: { target: number } } }[] }).eyes.map((eye) => eye.springs.lt.target);
    mascot.shut(true);
    expect(lid()).toEqual([0.5, 0.5]);
    void mascot.play("peek");
    await vi.advanceTimersByTimeAsync(400);
    expect(lid()[1]).toBeLessThan(0.5);
    mascot.hold([-0.5, 0.7], true);
    expect(lid()).toEqual([0.5, 0.5]);
    void mascot.play("delight");
    expect(lid()).toEqual([0, 0]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(lid()).toEqual([0.5, 0.5]);
    mascot.shut(false);
    expect(lid()).toEqual([0, 0]);
    mascot.destroy();
    vi.useRealTimers();
  });

  it("follows the pointer only when it is close", () => {
    vi.useFakeTimers();
    const parts = eyes();
    // jsdom lays nothing out: one SVG unit is one pixel, from the top left corner.
    parts[0]!.group.ownerSVGElement!.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) as DOMMatrix;
    const mascot = new Mascot(parts, { radius: 40, ...onPage(parts) });
    const target = () => (mascot as unknown as { eyes: { springs: { gx: { target: number } } }[] }).eyes.map((eye) => eye.springs.gx.target);
    const rest = target();
    mascot.lookAt(100 + NEAR + 50, 0);
    expect(target()).toEqual(rest);
    mascot.lookAt(-200, 0);
    expect(target()[0]).toBeLessThan(-0.5);
    // Just inside the edge, the eyes have barely left rest.
    mascot.lookAt(-NEAR + 4, 0);
    expect(Math.abs(target()[0]! - rest[0]!)).toBeLessThan(0.1);
    mascot.lookAt(-NEAR - 50, 0);
    expect(target()).toEqual(rest);
    mascot.destroy();
    vi.useRealTimers();
  });

  it("does not look lower than told, for eyes half hidden behind an edge", () => {
    const parts = eyes();
    parts[0]!.group.ownerSVGElement!.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) as DOMMatrix;
    const mascot = new Mascot(parts, { radius: 40, lowest: 0.2, ...onPage(parts) });
    const target = () => (mascot as unknown as { eyes: { springs: { gy: { target: number } } }[] }).eyes.map((eye) => eye.springs.gy.target);
    mascot.lookAt(0, 150);
    expect(target()).toEqual([0.2, 0.2]);
    mascot.lookAt(0, -150);
    expect(target()[0]).toBeLessThan(-0.5);
    mascot.destroy();
  });

  it("follows the pointer everywhere when told to, but in the two bottom corners", () => {
    const parts = eyes();
    parts[0]!.group.ownerSVGElement!.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) as DOMMatrix;
    const mascot = new Mascot(parts, { radius: 40, everywhere: true, ...onPage(parts) });
    const target = () => (mascot as unknown as { eyes: { springs: { gy: { target: number } } }[] }).eyes.map((eye) => eye.springs.gy.target);
    const rest = target();
    const { innerWidth: width, innerHeight: height } = window;
    mascot.lookAt(width / 2, height);
    expect(target()[0]).toBeGreaterThan(0.5);
    for (const x of [0, width]) {
      mascot.lookAt(x, height);
      expect(target()).toEqual(rest);
      mascot.lookAt(x, height / 2);
      expect(target()).not.toEqual(rest);
    }
    mascot.destroy();
  });

  it("a click draws among several moods, never the same twice in a row", () => {
    expect(pickMood(CLICK, undefined, () => 0)).toBe("startle");
    expect(pickMood(CLICK, "startle", () => 0)).toBe("wink");
    expect(pickMood(CLICK, undefined, () => 0.999999)).toBe("hesitate");
    const total = Object.values(CLICK).reduce((sum, weight) => sum + weight, 0);
    expect(pickMood(CLICK, undefined, () => 5.5 / total)).toBe("wink");
    expect(pickMood(CLICK, undefined, () => 7.5 / total)).toBe("delight");
  });

  it("left alone, only breathes and drifts, a few times a second", async () => {
    vi.useFakeTimers();
    // High draws: the first blink and the first mood come after the time measured here.
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const mascot = new Mascot(eyes(), { radius: 40 });
    mascot.show(true, 48);
    mascot.live(LIVELY);
    await vi.advanceTimersByTimeAsync(500);
    const step = vi.spyOn(mascot, "step");
    await vi.advanceTimersByTimeAsync(3500);
    expect(step.mock.calls.length).toBeGreaterThan(10);
    expect(step.mock.calls.length).toBeLessThan(40);
    mascot.destroy();
    vi.useRealTimers();
  });

  it("behind a window, neither plays nor draws, then lives again", async () => {
    vi.useFakeTimers();
    const parts = eyes();
    const svg = parts[0]!.group.ownerSVGElement!;
    const mascot = new Mascot(parts, { radius: 40, ...onPage(parts) });
    mascot.show(true, 48);
    mascot.live(LIVELY);
    await vi.advanceTimersByTimeAsync(500);
    svg.setAttribute("data-page-blur", "");
    await vi.advanceTimersByTimeAsync(200);
    const before = drawn(parts);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(drawn(parts)).toEqual(before);
    svg.removeAttribute("data-page-blur");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(drawn(parts)).not.toEqual(before);
    mascot.destroy();
    vi.useRealTimers();
  });

  it("a logo at rest draws nothing", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const mascot = new Mascot(eyes(), { radius: 40 });
    mascot.show(true, 12);
    mascot.live(LIVELY);
    await vi.advanceTimersByTimeAsync(500);
    const step = vi.spyOn(mascot, "step");
    await vi.advanceTimersByTimeAsync(3500);
    expect(step).not.toHaveBeenCalled();
    mascot.destroy();
    vi.useRealTimers();
  });

  it("does not move with reduce motion", async () => {
    const parts = eyes();
    const mascot = new Mascot(parts, { radius: 40, still: true, ...onPage(parts) });
    const before = drawn(parts);
    await mascot.play("startle");
    mascot.lookAt(500, 500);
    expect(drawn(parts)).toEqual(before);
  });
});
