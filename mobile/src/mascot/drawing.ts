import type { Drawn } from "@choosy/shared/mascot";
import { BlendMode, createPicture, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, vec, type SkCanvas, type SkPaint, type SkPath, type SkPicture } from "@shopify/react-native-skia";

/**
 * The little of SVG that the eyes are written with, drawn on a canvas and moved by its attributes, as the page of a browser would:
 * a library that reads the whole of SVG would read it again at each frame.
 */
export class Part implements Drawn {
  readonly children: Part[] = [];
  private readonly attributes: Record<string, string> = {};
  /** What never moves is drawn once. */
  private once: SkPicture | undefined;

  constructor(
    readonly tag: string,
    private readonly changed: () => void,
  ) {}

  get(name: string): string | undefined {
    return this.attributes[name];
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
    this.changed();
  }
  number(name: string, otherwise = 0) {
    const value = this.attributes[name];
    return value === undefined ? otherwise : +value;
  }

  private get moves(): boolean {
    return this.attributes["data-k"] !== undefined || this.children.some((child) => child.moves);
  }

  paint(canvas: SkCanvas, all: Map<string, Part>, inherited = "#000") {
    if (this.tag !== "g" || this.children.length < 10 || this.children.some((child) => child.moves)) return this.paintNow(canvas, all, inherited);
    this.once ??= createPicture((once) => this.children.forEach((child) => child.paint(once, all, this.get("fill") ?? inherited)));
    this.within(canvas, () => canvas.drawPicture(this.once!));
  }

  /** Placed and faded as a whole. */
  within(canvas: SkCanvas, draw: () => void) {
    const opacity = this.number("opacity", 1);
    if (opacity <= 0) return;
    const count = canvas.save();
    place(canvas, this.get("transform"));
    if (opacity < 1) {
      const faded = Skia.Paint();
      faded.setAlphaf(opacity);
      canvas.saveLayer(faded);
    }
    draw();
    canvas.restoreToCount(count);
  }

  private paintNow(canvas: SkCanvas, all: Map<string, Part>, inherited: string) {
    if (this.tag === "defs") return;
    const fill = this.get("fill") ?? inherited;
    if (this.tag === "g") return this.within(canvas, () => this.children.forEach((child) => child.paint(canvas, all, fill)));
    const opacity = this.number("opacity", 1);
    if (opacity <= 0) return;
    const path = this.tag === "path" ? pathOf(this.get("d")) : null;
    if (this.tag === "path" && !path) return;
    const count = canvas.save();
    place(canvas, this.get("transform"));
    for (const [colour, isStroke] of [[fill, false], [this.get("stroke") ?? "none", true]] as const) {
      if (colour === "none") continue;
      const paint = this.paintOf(colour, all);
      if (isStroke) {
        paint.setStyle(PaintStyle.Stroke);
        paint.setStrokeWidth(this.number("stroke-width", 1));
        if (this.get("stroke-linecap") === "round") paint.setStrokeCap(StrokeCap.Round);
        if (this.get("stroke-linejoin") === "round") paint.setStrokeJoin(StrokeJoin.Round);
      }
      if (this.get("shape-rendering") === "crispEdges") paint.setAntiAlias(false);
      paint.setAlphaf(paint.getColor()[3]! * opacity);
      if (this.tag === "circle") canvas.drawCircle(this.number("cx"), this.number("cy"), Math.max(0, this.number("r")), paint);
      else if (this.tag === "rect") canvas.drawRect(this.box, paint);
      else if (path) canvas.drawPath((isStroke && this.drawnPart(path)) || path, paint);
    }
    canvas.restoreToCount(count);
  }

  /** A line that draws itself: a dash as long as the line, moved along it. */
  private drawnPart(path: SkPath) {
    const offset = this.get("stroke-dashoffset");
    if (this.get("pathLength") !== "1" || offset === undefined) return null;
    return Skia.Path.Trim(path, 0, Math.min(1, Math.max(0.0001, 1 - +offset)), false);
  }

  private get box() {
    if (this.tag === "circle") {
      const r = this.number("r");
      return Skia.XYWHRect(this.number("cx") - r, this.number("cy") - r, 2 * r, 2 * r);
    }
    return Skia.XYWHRect(this.number("x"), this.number("y"), this.number("width"), this.number("height"));
  }

  private paintOf(colour: string, all: Map<string, Part>): SkPaint {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setBlendMode(BlendMode.SrcOver);
    const id = /^url\(#(.+)\)$/.exec(colour)?.[1];
    const gradient = id && all.get(id);
    if (!gradient) {
      paint.setColor(colourOf(colour));
      return paint;
    }
    const colours = gradient.children.map((stop) => {
      const shade = colourOf(stop.get("stop-color") ?? "#000");
      return Float32Array.of(shade[0]!, shade[1]!, shade[2]!, stop.number("stop-opacity", 1));
    });
    const at = gradient.children.map((stop) => stop.number("offset"));
    if (gradient.tag === "radialGradient") {
      paint.setShader(Skia.Shader.MakeRadialGradient(vec(gradient.number("cx"), gradient.number("cy")), gradient.number("r"), colours, at, TileMode.Clamp));
      return paint;
    }
    // Along the shape, unless its units are those of the drawing.
    const { x, y, width, height } = gradient.get("gradientUnits") ? { x: 0, y: 0, width: 1, height: 1 } : this.box;
    const on = (side: 1 | 2) => vec(x + gradient.number(`x${side}`, side - 1) * width, y + gradient.number(`y${side}`) * height);
    paint.setShader(Skia.Shader.MakeLinearGradient(on(1), on(2), colours, at, TileMode.Clamp));
    return paint;
  }
}

const colourOf = (colour: string) => Skia.Color(colour.replace(/^rgb\((\d+) (\d+) (\d+)\)$/, "rgb($1, $2, $3)"));

/** The paths that come back: those that do not move, and the shapes of the eyes at rest. */
const paths = new Map<string, SkPath | null>();
export function pathOf(d: string | undefined): SkPath | null {
  if (!d) return null;
  const known = paths.get(d);
  if (known !== undefined) return known;
  const path = Skia.Path.MakeFromSVGString(d);
  if (paths.size > 600) paths.clear();
  paths.set(d, path);
  return path;
}

function place(canvas: SkCanvas, transform: string | undefined) {
  if (!transform) return;
  for (const [, name, values] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b] = values!.split(/[ ,]+/).map(Number);
    if (name === "translate") canvas.translate(a, b ?? 0);
    else if (name === "rotate") canvas.rotate(a, 0, 0);
    else if (name === "scale") canvas.scale(a, b ?? a);
  }
}

/** Reads a drawing. `named`: its parts by `id`, and those that move by `data-k`. */
export function read(markup: string, changed: () => void) {
  const root = new Part("g", changed);
  const named = new Map<string, Part>();
  const moving = new Map<string, Part>();
  const open = [root];
  for (const [, isEnd, tag, inside, isAlone] of markup.matchAll(/<(\/?)([\w]+)((?:\s+[\w-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (isEnd) {
      open.pop();
      continue;
    }
    const part = new Part(tag!, changed);
    for (const [, name, value] of inside!.matchAll(/([\w-]+)="([^"]*)"/g)) {
      part.setAttribute(name!, value!);
      if (name === "id") named.set(value!, part);
      if (name === "data-k") moving.set(value!, part);
    }
    open.at(-1)!.children.push(part);
    if (!isAlone) open.push(part);
  }
  return { root, named, moving };
}
