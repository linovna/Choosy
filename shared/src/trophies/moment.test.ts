import { RECORD_NAMES } from "../ranking";
import { hsl } from "./draw";
import { AT_REST, posed, staged } from "./moment";
import { MOTIONS } from "./motions";
import { follow, move, morph } from "./scene";
import { skinNamed, SKINS, trophyDrawing, trophyStage, type SkinName } from "./skins";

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

test("every skin is drawn with what a phone reads, at rest and at any moment", () => {
  const unread = /style=|NaN|undefined|hsl\(|#[0-9a-f]{8}|#[0-9a-f]{4}"|feDropShadow|pathLength|<ellipse[^>]*="url/;
  for (const name of Object.keys(SKINS) as SkinName[]) {
    if (name === "classic") continue;
    // Some draw each ranking differently.
    for (const record of RECORD_NAMES) for (let ranking = 0; ranking < 60; ranking++) expect(staged(trophyDrawing(name, record, ranking, 200)!)(0), name).not.toMatch(unread);
    const { acts } = skinNamed(name);
    // All that it may do, as it is drawn by lot.
    const all = acts ? [0.01, 0.1, 0.3, 0.5, 0.7, 0.85, 0.99].flatMap((chance) => [1, 4].map((inARow) => acts(chance, inARow, 3, 2))) : [undefined];
    for (const act of all) {
      const stage = trophyStage(name, "diamond", 3, act, 200);
      if (stage) for (const at of [0, 0.31, 0.5, 0.87, 1]) expect(staged(stage.drawing, stage.scene)(at), name).not.toMatch(unread);
    }
  }
}, 30_000); // Only calculations, long on a slow computer.

test("a colour by its hue is the one that a browser shows", () => {
  expect([hsl(0, 100, 50), hsl(120, 100, 25), hsl(210, 50, 40), hsl(-60, 100, 50), hsl(49, 96, 68)]).toEqual(["#ff0000", "#008000", "#336699", "#ff00ff", "#fcdf5f"]);
});

test("the motion of a whole trophy is read as a browser plays it, and only when there is one", () => {
  expect(posed(MOTIONS.play)).toBeUndefined();
  const flip = posed(MOTIONS.flip)!;
  expect(flip.at(0.999).flip).toBeGreaterThan(350);
  expect(flip.at(1)).toEqual(AT_REST);
  const swing = posed(MOTIONS.swing)!;
  expect(swing.origin).toEqual([0.5, 0]);
  expect(swing.at(0.2).rotate).toBeCloseTo(18);
  expect(posed(MOTIONS.shine)!.at(0.5)).toMatchObject({ light: 1.7, scaleX: 1.15, scaleY: 1.15 });
  expect(posed(MOTIONS.toss)!.at(0.25).y).toBeCloseTo(-0.32);
  expect(posed(MOTIONS.flicker)!.at(1 / 7).opacity).toBeCloseTo(0.2);
});
