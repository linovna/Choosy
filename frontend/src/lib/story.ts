/**
 * Images for the stories of Instagram, TikTok or Snapchat, drawn by the browser: the server has nothing to do. The apps cover
 * the top and the bottom of a story with their own buttons: what matters stays between TOP and BOTTOM.
 */
import type { ComparedTrack, Person, RecordName, Track } from "@/lib/api";
import { verdict } from "@/lib/compatibility";
import { percent } from "@/lib/format";
import { SHINE, restPose } from "@/lib/mascot";
import { designOf, PALETTES, pathsOf, SIDE } from "@/lib/pixel-avatar";
import { RECORDS } from "@/lib/ranking";
import { rarityVerdict, alongLine } from "@/lib/taste-map";
import { skinOf, trophyUrl } from "@/lib/trophies";
import { INK, LILAC, PLUM, PURPLE, RAMPS, TURN } from "@/lib/trophies/draw";
import { LETTERS, WORDMARK } from "@/lib/wordmark";

const WIDTH = 1080;
const HEIGHT = 1920;
const SIDES = 96;
const TOP = 250;
const BOTTOM = 1570;
const MIDDLE = WIDTH / 2;
const ROOM = WIDTH - 2 * SIDES;

const WHITE = "#fdfcfe";
const GREY = "#c9c5cf";
const CARD = "rgb(255 255 255 / 0.09)";
const DISPLAY = "800 {} 'Bricolage Grotesque Variable', sans-serif";
const PLAIN = "600 {} 'Geist Variable', sans-serif";

type Someone = Pick<Person, "user_id" | "username" | "avatar_url" | "avatar_design">;
type Song = Pick<Track, "track_id" | "title" | "cover_url">;

export interface Story {
  /** In the name of the file. */
  name: string;
  /** To choose between several. */
  label: string;
  /** What the image says, for those who do not see it. */
  alt: string;
  /** Changes with what is drawn. */
  key: string;
  draw: (sheet: Sheet) => Promise<void>;
  /** Asked to those who see it, before the address of the site. */
  question: string;
}

const story = (name: string, label: string, alt: string, data: unknown, draw: Story["draw"], question = "Would you agree?"): Story => ({ question, name, label, alt, key: JSON.stringify(data), draw });

/** How much I agree with someone on an album or a playlist. */
export function compatibilityStory(data: { me: Someone; person: Someone; score: number; title: string; cover: string | null; disagreement?: ComparedTrack }): Story {
  const { me, person, score, title, cover, disagreement } = data;
  return story("compatibility", "You two", `${percent(score)} compatible with ${person.username} on ${title}`, data, async (sheet) => {
    await sheet.background(cover);
    await Promise.all([sheet.avatar(me, MIDDLE - 112, 440, 280), sheet.avatar(person, MIDDLE + 112, 440, 280)]);
    sheet.text(percent(score), { y: 925, size: 400, colour: LILAC });
    sheet.text(verdict(score), { y: 1040, size: 88, lines: 2 });
    sheet.text(`with ${person.username}, on ${title}`, { y: sheet.last + 74, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    if (disagreement) {
      const top = Math.max(sheet.last + 80, 1290);
      sheet.card(top, 220);
      sheet.text("We will never agree on", { y: top + 82, size: 40, font: PLAIN, colour: GREY });
      sheet.text(short(disagreement.track.title), { y: top + 162, size: 64, width: ROOM - 96 });
    }
  });
}

/** The first tracks of a ranking. */
export function topStory(data: { title: string; by: string | null; cover: string | null; tracks: Song[]; ofTheWeek: boolean }): Story {
  const { title, by, cover, tracks, ofTheWeek } = data;
  return story("top", "Your top", `My top ${tracks.length} of ${title}: ${tracks.map((t) => t.title).join(", ")}`, data, async (sheet) => {
    await sheet.background(cover);
    if (ofTheWeek) sheet.text("Album of the week", { y: TOP + 40, size: 48, colour: LILAC });
    await sheet.cover(cover, MIDDLE - 200, ofTheWeek ? TOP + 85 : TOP + 50, 400);
    sheet.text(`My top ${tracks.length}`, { y: ofTheWeek ? 868 : 840, size: 112 });
    sheet.text(by ? `${title}, ${by}` : title, { y: sheet.last + 78, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    sheet.songs(tracks, sheet.last + 66, BOTTOM);
  });
}

/** My two favourites, without saying which comes first: those who see it answer. */
export function duelStory(data: { title: string; isAlbum: boolean; cover: string | null; pair: [Song, Song] }): Story {
  const { title, isAlbum, cover, pair } = data;
  return story("duel", "A duel", `Which would you pick: ${pair[0].title} or ${pair[1].title}?`, data, async (sheet) => {
    await sheet.background(cover);
    sheet.text("Which would you pick?", { y: 450, size: 120, lines: 2 });
    sheet.text(`My two favourites of ${title}`, { y: sheet.last + 90, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    // Always in the same order for the same two, which does not tell mine.
    const sides = [...pair].sort((a, b) => a.track_id - b.track_id);
    const y = Math.max(sheet.last + 100, 800);
    const size = (ROOM - 48) / 2;
    const tones = [PURPLE, "#e76624"];
    await Promise.all(
      sides.map(async (song, i) => {
        const x = SIDES + i * (size + 48);
        // In an album, both have the same cover: the colours and the titles tell them apart.
        if (isAlbum || !song.cover_url) sheet.panel(x, y, size, tones[i]!, "AB"[i]!);
        else await sheet.cover(song.cover_url, x, y, size);
        sheet.text(short(song.title), { x: x + size / 2, y: y + size + 92, size: 60, width: size, lines: 3 });
      }),
    );
    sheet.disc(MIDDLE, y + size / 2, 74, "or");
  });
}

/** A record just earned. */
export function recordStory(data: { record: RecordName; skin: string | null; ranking: number; title: string; cover: string | null }): Story {
  const { record, skin, ranking, title, cover } = data;
  const { rounds } = RECORDS.find((r) => r.name === record)!;
  return story("record", "Your record", `${record} record on ${title}`, data, async (sheet) => {
    await sheet.background(cover);
    sheet.rays(MIDDLE, 700, 900, RAMPS[record][2]);
    await sheet.record(record, skin, ranking, MIDDLE, 700, 620);
    sheet.text(`${record[0]!.toUpperCase()}${record.slice(1)} record`, { y: 1190, size: 132, colour: RAMPS[record][2] });
    sheet.text(title, { y: 1296, size: 68, lines: 2 });
    sheet.text(`Every track has played ${rounds} duels`, { y: sheet.last + 78, size: 44, font: PLAIN, colour: GREY });
  }, "What about you?");
}

/** The songs at the top of one's profile. */
export function favouritesStory(data: { tracks: (Song & Pick<Track, "artist">)[] }): Story {
  const tracks = data.tracks.slice(0, 5);
  return story("favourites", "Favourites", `My favourite songs: ${tracks.map((t) => t.title).join(", ")}`, data, async (sheet) => {
    const [first, ...others] = tracks;
    await sheet.background(first!.cover_url);
    sheet.text(tracks.length === 5 ? "My five favourites" : "My favourites", { y: 370, size: 100 });
    await sheet.cover(first!.cover_url, MIDDLE - 260, 440, 520);
    sheet.text(short(first!.title), { y: 1048, size: 72 });
    sheet.text(first!.artist, { y: 1108, size: 42, font: PLAIN, colour: GREY });
    const gap = 28;
    const size = 201;
    const left = MIDDLE - (others.length * (size + gap) - gap) / 2;
    await Promise.all(
      others.map(async (song, i) => {
        const x = left + i * (size + gap);
        await sheet.cover(song.cover_url, x, 1190, size);
        sheet.text(short(song.title), { x: x + size / 2, y: 1440, size: 32, font: PLAIN, width: size, lines: 2 });
      }),
    );
  }, "What about you?");
}

/** Where my taste stands between mainstream and niche. */
export function tasteStory(data: { me: Someone; rarity: number; sentence: string }): Story {
  const { me, rarity, sentence } = data;
  return story("taste", "Your taste", `${rarityVerdict(rarity)}. ${sentence}`, data, async (sheet) => {
    await sheet.background(null);
    sheet.text("My taste in music", { y: 520, size: 52, font: PLAIN, colour: GREY });
    sheet.text(rarityVerdict(rarity), { y: 670, size: 128, lines: 3 });
    const y = 1060;
    const [left, right] = [SIDES + 70, WIDTH - SIDES - 70];
    const x = left + (right - left) * alongLine(rarity);
    sheet.crowd(left, right, y, x);
    await sheet.avatar(me, x, y, 190);
    sheet.text("Mainstream", { x: SIDES, y: y + 190, size: 42, font: PLAIN, colour: GREY, align: "left" });
    sheet.text("Niche", { x: WIDTH - SIDES, y: y + 190, size: 42, font: PLAIN, colour: GREY, align: "right" });
    sheet.text(sentence, { y: 1400, size: 60, lines: 2 });
  }, "What about you?");
}

/** Everyone who answered a link, the closest to me first. */
export function groupStory(data: { title: string; cover: string | null; people: (Someone & { compatibility: number })[]; divides: string | null }): Story {
  const { title, cover, divides } = data;
  const people = data.people.slice(0, divides ? 4 : 5);
  return story("group", "The group", `Who agrees with me on ${title}: ${people.map((p) => `${p.username} ${percent(p.compatibility)}`).join(", ")}`, data, async (sheet) => {
    await sheet.background(cover);
    sheet.text("Who agrees with me?", { y: 380, size: 96, lines: 2 });
    sheet.text(`On ${title}`, { y: sheet.last + 84, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    const from = sheet.last + 70;
    const row = Math.min(190, ((divides ? BOTTOM - 260 : BOTTOM) - from) / people.length);
    await Promise.all(
      people.map(async (person, i) => {
        const y = from + (i + 0.5) * row;
        const size = Math.min(124, row - 28);
        await sheet.avatar(person, SIDES + size / 2, y, size);
        sheet.text(person.username, { x: SIDES + size + 40, y: y + 20, size: 58, align: "left", width: ROOM - size - 290 });
        sheet.text(percent(person.compatibility), { x: WIDTH - SIDES, y: y + 28, size: 88, align: "right", colour: i === 0 ? LILAC : WHITE });
      }),
    );
    if (divides) {
      sheet.card(BOTTOM - 220, 220);
      sheet.text("What divides us", { y: BOTTOM - 138, size: 40, font: PLAIN, colour: GREY });
      sheet.text(short(divides), { y: BOTTOM - 58, size: 64, width: ROOM - 96 });
    }
  });
}

export interface DrawnStory {
  file: Blob;
  /** To show it: the image itself, so that nothing has to be freed. */
  address: string;
}

/** `host`: the address of the site, to type for those who only see the image. */
export async function drawStory({ draw, question }: Story, host: string): Promise<DrawnStory> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  // A font is only there once something uses it.
  await Promise.all([DISPLAY, PLAIN].map((font) => document.fonts.load(font.replace("{}", "48px"))));
  const sheet = new Sheet(ctx);
  await draw(sheet);
  sheet.logo(MIDDLE, 178, 62);
  sheet.pill(`${question} ${host}`, 1668);
  const file = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"));
  return { file, address: canvas.toDataURL("image/jpeg", 0.9) };
}

interface TextOptions {
  /** The baseline of the first line. */
  y: number;
  x?: number;
  /** Smaller when it does not fit, down to two thirds. Then it is cut. */
  size: number;
  font?: string;
  colour?: string;
  align?: "left" | "center" | "right";
  width?: number;
  lines?: number;
}

class Sheet {
  /** The baseline of the last line written. */
  last = 0;
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  text(text: string, { y, x = MIDDLE, size, font = DISPLAY, colour = WHITE, align = "center", width = ROOM, lines = 1 }: TextOptions) {
    const { ctx } = this;
    let scale = size;
    let fitted: string[];
    for (; ; scale -= 4) {
      ctx.font = font.replace("{}", `${scale}px`);
      fitted = wrapped(text, width, (part) => ctx.measureText(part).width);
      const fits = fitted.length <= lines && fitted.every((part) => ctx.measureText(part).width <= width);
      if (fits) {
        // As many lines, of about the same length: no word alone on the last one.
        for (let narrower = width * 0.95; narrower > width / 3; narrower -= width / 20) {
          const even = wrapped(text, narrower, (part) => ctx.measureText(part).width);
          if (even.length > fitted.length || even.some((part) => ctx.measureText(part).width > narrower)) break;
          fitted = even;
        }
        break;
      }
      if (scale <= (size * 2) / 3) {
        const rest = fitted.slice(lines - 1).join(" ");
        fitted = [...fitted.slice(0, lines - 1), cut(rest, width, (part) => ctx.measureText(part).width)];
        break;
      }
    }
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    fitted.forEach((part, i) => ctx.fillText(part, x, y + i * scale * 1.08));
    this.last = y + (fitted.length - 1) * scale * 1.08;
  }

  /** The colours of a cover, out of focus, on the page of the app. `filter: blur` does not exist in Safari: growing a tiny image does it. */
  async background(cover: string | null) {
    const { ctx } = this;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const image = await picture(cover);
    if (image) {
      let blurred: CanvasImageSource = image;
      for (const side of [64, 12, 6, 24, 96]) {
        const step = document.createElement("canvas");
        [step.width, step.height] = [side, side];
        const small = step.getContext("2d")!;
        small.imageSmoothingQuality = "high";
        small.drawImage(blurred, 0, 0, side, side);
        blurred = step;
      }
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = 0.75;
      ctx.drawImage(blurred, (WIDTH - HEIGHT) / 2, 0, HEIGHT, HEIGHT);
      ctx.globalAlpha = 1;
      // A dark cover has no colours to give.
      this.glow(0, 0, 1100, PLUM, 0.25);
      this.glow(WIDTH, HEIGHT, 1000, PLUM, 0.25);
    } else {
      this.glow(MIDDLE, 300, 1300, PLUM, 0.75);
      this.glow(WIDTH, HEIGHT, 900, PLUM, 0.5);
    }
    // White text has to stand out on any cover.
    const shade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    shade.addColorStop(0, "rgb(15 13 19 / 0.45)");
    shade.addColorStop(0.45, "rgb(15 13 19 / 0.4)");
    shade.addColorStop(1, "rgb(15 13 19 / 0.8)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  async cover(src: string | null, x: number, y: number, size: number) {
    const { ctx } = this;
    const image = await picture(src);
    this.shadowed(() => {
      ctx.fillStyle = "#29272e";
      this.rounded(x, y, size, size, size * 0.07);
      ctx.fill();
    });
    if (!image) return this.eyes(x + size / 2, y + size / 2, size * 0.16);
    ctx.save();
    this.rounded(x, y, size, size, size * 0.07);
    ctx.clip();
    ctx.drawImage(image, x, y, size, size);
    ctx.restore();
  }

  async avatar(person: Someone, x: number, y: number, size: number) {
    const { ctx } = this;
    const photo = await picture(person.avatar_url);
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, size / 2 + size * 0.045, 0, TURN);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, TURN);
    ctx.clip();
    if (photo) ctx.drawImage(photo, x - size / 2, y - size / 2, size, size);
    else {
      const design = designOf(person);
      ctx.fillStyle = PALETTES[design.palette][0];
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.translate(x - size / 2, y - size / 2);
      ctx.scale(size / SIDE, size / SIDE);
      for (const { color, d } of pathsOf(design)) {
        ctx.fillStyle = color;
        ctx.fill(new Path2D(d));
      }
    }
    ctx.restore();
  }

  /** A numbered list, spread over the room there is. */
  songs(tracks: Song[], from: number, to: number) {
    const row = Math.min(150, (to - from) / tracks.length);
    const top = from + (to - from - row * tracks.length) / 2;
    tracks.forEach(({ title }, i) => {
      const y = top + i * row;
      this.card(y, row - 16);
      const baseline = y + (row - 16) / 2;
      this.text(String(i + 1), { x: SIDES + 72, y: baseline + 28, size: 80, colour: LILAC });
      this.text(short(title), { x: SIDES + 142, y: baseline + 18, size: 54, align: "left", width: ROOM - 190 });
    });
  }

  card(y: number, height: number) {
    this.ctx.fillStyle = CARD;
    this.rounded(SIDES, y, ROOM, height, 44);
    this.ctx.fill();
  }

  panel(x: number, y: number, size: number, colour: string, letter: string) {
    this.shadowed(() => {
      this.ctx.fillStyle = colour;
      this.rounded(x, y, size, size, size * 0.07);
      this.ctx.fill();
    });
    this.text(letter, { x: x + size / 2, y: y + size * 0.67, size: size * 0.52 });
  }

  disc(x: number, y: number, radius: number, word: string) {
    const { ctx } = this;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TURN);
    ctx.fill();
    this.text(word, { x, y: y + 18, size: 60 });
  }

  async record(record: RecordName, skin: string | null, ranking: number, x: number, y: number, size: number) {
    const { ctx } = this;
    const drawing = await picture(trophyUrl(skinOf(skin), record, ranking) ?? null);
    if (drawing) return this.shadowed(() => ctx.drawImage(drawing, x - size / 2, y - size / 2, size, size));
    // The classic one, which is made of styles in the app: `record-*` in index.css.
    const [, , metal, light] = RAMPS[record];
    const circle = (radius: number) => {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TURN);
    };
    const shine = ctx.createConicGradient(TURN * (20 / 360 - 0.25), x, y);
    for (const [at, colour] of [[0, metal], [0.12, light], [0.25, metal], [0.5, metal], [0.62, light], [0.75, metal], [1, metal]] as const) shine.addColorStop(at, colour);
    this.shadowed(() => {
      ctx.fillStyle = shine;
      circle(size / 2);
      ctx.fill();
    });
    ctx.strokeStyle = "rgb(0 0 0 / 0.14)";
    ctx.lineWidth = 3;
    for (let radius = size * 0.15; radius < size / 2 - 4; radius += 11) {
      circle(radius);
      ctx.stroke();
    }
    ctx.fillStyle = light;
    circle(size * 0.14);
    ctx.fill();
    ctx.fillStyle = INK;
    circle(size * 0.045);
    ctx.fill();
  }

  /** Wide rays of light behind a record. */
  rays(x: number, y: number, radius: number, colour: string) {
    const { ctx } = this;
    const light = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius);
    light.addColorStop(0, `${colour}66`);
    light.addColorStop(1, `${colour}00`);
    ctx.fillStyle = light;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TURN;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, radius, angle - 0.11, angle + 0.11);
      ctx.fill();
    }
  }

  /** Everyone between mainstream and niche, most of them in the middle: an idea of a crowd, not their real places. */
  crowd(left: number, right: number, y: number, mine: number) {
    const { ctx } = this;
    const steps = 46;
    for (let i = 0; i <= steps; i++) {
      const share = i / steps;
      const x = left + share * (right - left);
      const height = 26 + 190 * Math.exp(-((share - 0.5) ** 2) / 0.045);
      ctx.fillStyle = Math.abs(x - mine) < 100 ? LILAC : "rgb(255 255 255 / 0.22)";
      this.rounded(x - 5, y - height / 2, 10, height, 5);
      ctx.fill();
    }
  }

  pill(text: string, y: number) {
    const { ctx } = this;
    ctx.font = PLAIN.replace("{}", "42px");
    const width = Math.min(ROOM, ctx.measureText(text).width + 96);
    ctx.fillStyle = WHITE;
    this.rounded(MIDDLE - width / 2, y - 58, width, 92, 46);
    ctx.fill();
    this.text(text, { y: y + 3, size: 42, font: PLAIN, colour: INK, width: ROOM - 80 });
  }

  logo(x: number, baseline: number, height: number) {
    const { ctx } = this;
    const scale = height / WORDMARK.capital;
    ctx.save();
    ctx.translate(x - (WORDMARK.width * scale) / 2, baseline);
    ctx.scale(scale, scale);
    ctx.fillStyle = WHITE;
    for (const [left, outline] of [...LETTERS.before, ...LETTERS.after]) {
      ctx.save();
      ctx.translate(left, 0);
      ctx.fill(new Path2D(outline));
      ctx.restore();
    }
    const { x: first, y, r, gap } = WORDMARK.eyes;
    for (const i of [0, 1]) this.eye(first + i * (2 * r + gap), y, r);
    ctx.restore();
  }

  eyes(x: number, y: number, r: number) {
    this.eye(x - r * 1.055, y, r);
    this.eye(x + r * 1.055, y, r);
  }

  /** As `MascotEyes` draws them at rest. */
  private eye(x: number, y: number, r: number) {
    const { ctx } = this;
    const { dx, dy, reflection, pupil, glint, spark } = restPose(r);
    const dot = ({ cx, cy, r: radius }: { cx: number; cy: number; r: number }, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TURN);
      ctx.fill();
    };
    ctx.save();
    ctx.translate(x + dx, y + dy);
    dot({ cx: 0, cy: 0, r }, PURPLE);
    ctx.save();
    ctx.rotate((parseFloat(reflection.transform.slice("rotate(".length)) * TURN) / 360);
    ctx.fillStyle = "#8a24e6";
    ctx.fill(new Path2D(reflection.shade));
    ctx.fillStyle = "#7415cc";
    ctx.fill(new Path2D(reflection.deep));
    ctx.restore();
    dot(pupil, INK);
    dot(glint, WHITE);
    ctx.globalAlpha = 0.75;
    dot(spark, WHITE);
    ctx.globalAlpha = 1;
    ctx.scale(r, r);
    ctx.strokeStyle = WHITE;
    ctx.lineCap = "round";
    ctx.lineWidth = SHINE.width;
    ctx.stroke(new Path2D(SHINE.stroke));
    dot(SHINE.dot, WHITE);
    ctx.restore();
  }

  private glow(x: number, y: number, radius: number, colour: string, opacity: number) {
    const { ctx } = this;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, colour);
    light.addColorStop(1, `${colour}00`);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
  }

  private shadowed(draw: () => void) {
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / 0.5)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    draw();
    ctx.restore();
  }

  /** `roundRect` is too recent for some phones. */
  private rounded(x: number, y: number, width: number, height: number, radius: number) {
    const { ctx } = this;
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}

/** Null when it does not load: the image is drawn without it. Deezer lets any page draw its covers. */
function picture(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Words on as few lines as possible. A word longer than a line has one of its own. */
export function wrapped(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && measure(longer) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** Without the guests of a song, who take more room than its title. */
export const short = (title: string) => title.replace(/\s*[([](feat|ft|with|avec)\b.*?[)\]]/gi, "").trim() || title;

/** The beginning of a text too long, with an ellipsis. */
export function cut(text: string, width: number, measure: (text: string) => number): string {
  if (measure(text) <= width) return text;
  const letters = [...text];
  while (letters.length > 0 && measure(`${letters.join("").trimEnd()}…`) > width) letters.pop();
  return `${letters.join("").trimEnd()}…`;
}
