/** Skia, with the few words of the canvas of a browser that the stories use: `shared/src/story.ts` draws them once for the site and the app. */
import type { Pen } from "@choosy/shared/story";
import {
  BlendMode,
  ClipOp,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  vec,
  type SkCanvas,
  type SkColor,
  type SkImage,
  type SkMatrix,
  type SkPaint,
  type SkParagraph,
  type SkPath,
  type SkShader,
  type SkTypefaceFontProvider,
} from "@shopify/react-native-skia";

/** What Skia reads of a colour is older than `rgb(0 0 0 / 0.5)`. */
function colourOf(colour: string): SkColor {
  const parts = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(colour);
  return Skia.Color(parts ? `rgba(${parts[1]}, ${parts[2]}, ${parts[3]}, ${parts[4] ?? 1})` : colour);
}

class Gradient {
  private readonly stops: [number, SkColor][] = [];
  constructor(private readonly make: (colours: SkColor[], places: number[]) => SkShader) {}
  addColorStop(at: number, colour: string) {
    this.stops.push([at, colourOf(colour)]);
  }
  shader = () => this.make(this.stops.map(([, colour]) => colour), this.stops.map(([at]) => at));
}

/** An image that repeats, as a colour. */
export class Repeated {
  constructor(private readonly image: SkImage) {}
  shader = () => this.image.makeShaderOptions(TileMode.Repeat, TileMode.Repeat, FilterMode.Nearest, MipmapMode.None);
}

const BLENDS = { "source-over": BlendMode.SrcOver, saturation: BlendMode.Saturation, multiply: BlendMode.Multiply, overlay: BlendMode.Overlay };
const CAPS = { butt: StrokeCap.Butt, round: StrokeCap.Round, square: StrokeCap.Square };
const degrees = (angle: number) => (angle * 180) / Math.PI;

export interface Font {
  /** The first one that has the letter; then those of the phone, for a title in any writing. */
  families: string[];
  size: number;
  weight: number;
}
/** `Pen.font` is a text, as in a browser. */
export const fontAs = (font: Font) => JSON.stringify(font);

const FIRST = {
  fillStyle: "#000000" as string | object,
  strokeStyle: "#000000" as string | object,
  lineWidth: 1,
  lineCap: "butt" as Pen["lineCap"],
  globalAlpha: 1,
  globalCompositeOperation: "source-over" as Pen["globalCompositeOperation"],
  font: "",
  textAlign: "left" as Pen["textAlign"],
  shadowColor: "transparent",
  shadowBlur: 0,
  shadowOffsetY: 0,
  letterSpacing: 0,
};

export class SkiaPen implements Pen {
  fillStyle = FIRST.fillStyle;
  strokeStyle = FIRST.strokeStyle;
  lineWidth = FIRST.lineWidth;
  lineCap = FIRST.lineCap;
  globalAlpha = FIRST.globalAlpha;
  globalCompositeOperation = FIRST.globalCompositeOperation;
  font = FIRST.font;
  textAlign = FIRST.textAlign;
  shadowColor = FIRST.shadowColor;
  shadowBlur = FIRST.shadowBlur;
  shadowOffsetY = FIRST.shadowOffsetY;
  letterSpacing = FIRST.letterSpacing;
  private readonly before: (typeof FIRST)[] = [];
  private path = Skia.PathBuilder.Make();

  constructor(
    private readonly canvas: SkCanvas,
    private readonly fonts: SkTypefaceFontProvider,
  ) {}

  save() {
    this.before.push(Object.fromEntries(Object.keys(FIRST).map((key) => [key, this[key as keyof typeof FIRST]])) as typeof FIRST);
    this.canvas.save();
  }
  restore() {
    const before = this.before.pop();
    if (!before) return;
    Object.assign(this, before);
    this.canvas.restore();
  }
  translate(x: number, y: number) {
    this.canvas.translate(x, y);
  }
  scale(x: number, y: number) {
    this.canvas.scale(x, y);
  }
  rotate(angle: number) {
    this.canvas.rotate(degrees(angle), 0, 0);
  }

  beginPath() {
    this.path = Skia.PathBuilder.Make();
  }
  moveTo(x: number, y: number) {
    this.path.moveTo(x, y);
  }
  arc(x: number, y: number, radius: number, from: number, to: number) {
    const around = Skia.XYWHRect(x - radius, y - radius, 2 * radius, 2 * radius);
    // A whole turn is no turn at all for an arc of Skia.
    if (to - from >= 2 * Math.PI) this.path.addOval(around);
    else this.path.arcToOval(around, degrees(from), degrees(to - from), false);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number) {
    this.path.arcToTangent(x1, y1, x2, y2, radius);
  }
  closePath() {
    this.path.close();
  }

  fill(path?: object) {
    this.canvas.drawPath((path as SkPath | undefined) ?? this.path.build(), this.shadowed(this.paint(this.fillStyle)));
  }
  stroke(path?: object) {
    const paint = this.paint(this.strokeStyle);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(this.lineWidth);
    paint.setStrokeCap(CAPS[this.lineCap]);
    this.canvas.drawPath((path as SkPath | undefined) ?? this.path.build(), this.shadowed(paint));
  }
  clip() {
    this.canvas.clipPath(this.path.build(), ClipOp.Intersect, true);
  }
  fillRect(x: number, y: number, width: number, height: number) {
    this.canvas.drawRect(Skia.XYWHRect(x, y, width, height), this.shadowed(this.paint(this.fillStyle)));
  }
  drawImage(image: object, x: number, y: number, width: number, height: number) {
    const picture = image as SkImage;
    const whole = Skia.XYWHRect(0, 0, picture.width(), picture.height());
    this.canvas.drawImageRectOptions(picture, whole, Skia.XYWHRect(x, y, width, height), FilterMode.Linear, MipmapMode.Linear, this.shadowed(this.paint("#000000")));
  }

  measureText(text: string) {
    // With the space at its end, as in a browser.
    return { width: this.written(text).getMaxIntrinsicWidth() };
  }
  fillText(text: string, x: number, y: number) {
    const written = this.written(text);
    const width = written.getLongestLine();
    const left = this.textAlign === "center" ? x - width / 2 : this.textAlign === "right" || this.textAlign === "end" ? x - width : x;
    written.paint(this.canvas, left, y - (written.getLineMetrics()[0]?.baseline ?? 0));
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new Gradient((colours, places) => Skia.Shader.MakeLinearGradient(vec(x0, y0), vec(x1, y1), colours, places, TileMode.Clamp));
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    return new Gradient((colours, places) => Skia.Shader.MakeTwoPointConicalGradient(vec(x0, y0), r0, vec(x1, y1), r1, colours, places, TileMode.Clamp));
  }
  createConicGradient(from: number, x: number, y: number) {
    const turn: SkMatrix = Skia.Matrix().translate(x, y).rotate(from).translate(-x, -y);
    return new Gradient((colours, places) => Skia.Shader.MakeSweepGradient(x, y, colours, places, TileMode.Clamp, turn));
  }

  private paint(style: string | object): SkPaint {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setBlendMode(BLENDS[this.globalCompositeOperation]);
    if (typeof style === "string") paint.setColor(colourOf(style));
    else paint.setShader((style as Gradient | Repeated).shader());
    paint.setAlphaf(paint.getColor()[3]! * this.globalAlpha);
    return paint;
  }
  private shadowed(paint: SkPaint): SkPaint {
    // The blur of a canvas is twice the one of Skia.
    if (this.shadowBlur > 0) paint.setImageFilter(Skia.ImageFilter.MakeDropShadow(0, this.shadowOffsetY, this.shadowBlur / 2, this.shadowBlur / 2, colourOf(this.shadowColor), null));
    return paint;
  }
  private written(text: string): SkParagraph {
    const { families, size, weight } = JSON.parse(this.font) as Font;
    const shadows = this.shadowBlur > 0 ? [{ color: colourOf(this.shadowColor), blurRadius: this.shadowBlur / 2, offset: vec(0, this.shadowOffsetY) }] : [];
    const color = typeof this.fillStyle === "string" ? colourOf(this.fillStyle) : Skia.Color("white");
    const written = Skia.ParagraphBuilder.Make({ maxLines: 1 }, this.fonts)
      .pushStyle({ color, fontFamilies: families, fontSize: size, fontStyle: { weight }, letterSpacing: this.letterSpacing, shadows })
      .addText(text)
      .build();
    written.layout(100_000);
    return written;
  }
}
