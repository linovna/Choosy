import { staged } from "./moment";
import { follow, move, morph } from "./scene";
import { SKINS, trophyDrawing, trophyStage, type SkinName } from "./skins";

const wheel = '<g class="wheel"><path d="M0 0"/></g>';
const numbers = (svg: string) => [...svg.matchAll(/matrix\(([^)]*)\)/g)].map(([, inside]) => inside!.split(" ").map(Number));

test("a part is where its scene puts it, around the point that stays", () => {
  const at = staged(wheel, { wheel: { origin: "10px 10px", frames: "0%{transform:none}100%{transform:rotate(90deg);animation-timing-function:linear}" } });
  expect(numbers(at(0))).toEqual([[1, 0, 0, 1, 0, 0]]);
  expect(numbers(at(1))).toEqual([[0, 1, -1, 0, 20, 0]]);
});

test("halfway between two moments, it is halfway; a scene starts and ends at rest", () => {
  const at = staged(wheel, { wheel: move("0px 0px", "translate(8px,-4px)") });
  expect(numbers(at(0.25))).toEqual([[1, 0, 0, 1, 4, -2]]);
  expect(numbers(at(0.5))).toEqual([[1, 0, 0, 1, 8, -4]]);
  expect(numbers(at(1))).toEqual([[1, 0, 0, 1, 0, 0]]);
});

test("two transforms written otherwise still go from one to the other", () => {
  const at = staged(wheel, { wheel: { frames: "0%{transform:rotate(20deg);animation-timing-function:linear}100%{transform:translate(10px,0) scale(2)}" } });
  const [[a, b, , , e]] = numbers(at(0.5)) as [number[]];
  expect(e).toBe(5);
  expect(Math.atan2(b!, a!) * (180 / Math.PI)).toBeCloseTo(10, 1);
  expect(Math.hypot(a!, b!)).toBeCloseTo(1.5, 2);
});

test("what is only there meanwhile is seen, and an outline changes", () => {
  const flash = staged('<g class="flash" opacity="0"></g>', { flash: { frames: "0%,100%{opacity:0}50%{opacity:1}" } });
  expect(flash(0.5)).toBe('<g class="flash" opacity="1"></g>');
  const line = staged('<path id="line" d="M0 0L4-4"/>', { line: morph(1, (t) => `M0 0L${4 + t * 2}-${4 + t * 4}`) });
  expect(line(0.5)).toBe('<path id="line" d="M0 0L5 -6"/>');
});

test("a scene followed moment by moment does not ease between them", () => {
  const at = staged(wheel, { wheel: follow(4, (t) => `translate(${t * 40}px,0)`) });
  expect(numbers(at(0.1))[0]![4]).toBeCloseTo(4, 5);
});

test("every skin has a drawing without a style sheet, at rest and at any moment", () => {
  for (const name of Object.keys(SKINS) as SkinName[]) {
    if (name === "classic") continue;
    expect(staged(trophyDrawing(name, "diamond", 3)!)(0)).not.toMatch(/style=|NaN|undefined/);
    const stage = trophyStage(name, "gold", 3);
    if (stage) for (const at of [0, 0.31, 0.5, 0.87, 1]) expect(staged(stage.drawing, stage.scene)(at), name).not.toMatch(/style=|NaN|undefined/);
  }
});
