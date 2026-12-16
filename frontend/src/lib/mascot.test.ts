import { Mascot, MOODS, restPose, stepSpring, type EyeParts } from "@/lib/mascot";

const SVG = "http://www.w3.org/2000/svg";

function eyes(): EyeParts[] {
  const svg = document.createElementNS(SVG, "svg");
  document.body.append(svg);
  return [0, 100].map((cx) => {
    const make = <K extends "g" | "rect" | "circle">(tag: K) => svg.appendChild(document.createElementNS(SVG, tag));
    return { cx, cy: 0, group: make("g"), lid: make("rect"), pupil: make("circle"), glint: make("circle"), spark: make("circle") };
  });
}

const drawn = (parts: EyeParts[]) =>
  parts.map((eye) => [eye.group, eye.lid, eye.pupil].map((node) => node.outerHTML.replace(/-?\d+\.\d+/g, (n) => (+n).toFixed(2))));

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
    const mascot = new Mascot(parts, { radius: 40 });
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

  it("does not move with reduce motion", async () => {
    const parts = eyes();
    const mascot = new Mascot(parts, { radius: 40, still: true });
    const before = drawn(parts);
    await mascot.play("startle");
    mascot.lookAt(500, 500);
    expect(drawn(parts)).toEqual(before);
  });
});
