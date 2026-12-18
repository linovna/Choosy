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
import { dice } from "@/lib/eyes/draw";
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
const CARD = "rgb(255 255 255 / 0.08)";
const LILAC_CARD = "rgb(199 139 255 / 0.16)";
const ORANGE = "#ff7a2f";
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
    await Promise.all([sheet.avatar(me, MIDDLE - 118, 470, 290), sheet.avatar(person, MIDDLE + 118, 470, 290)]);
    sheet.text(percent(score), { y: 1000, size: 380, colour: LILAC, glow: true });
    sheet.text(verdict(score), { y: 1128, size: 92, lines: 2 });
    sheet.text(`with ${person.username}, on ${title}`, { y: sheet.last + 76, size: 46, font: PLAIN, colour: GREY, lines: 2 });
    if (disagreement) {
      const top = Math.max(sheet.last + 70, 1360);
      await sheet.tile(top, 200, disagreement.track.cover_url ?? cover, "We will never agree on", short(disagreement.track.title));
    }
  });
}

/** The first tracks of a ranking. */
export function topStory(data: { title: string; by: string | null; cover: string | null; tracks: Song[]; ofTheWeek: boolean }): Story {
  const { title, by, cover, tracks, ofTheWeek } = data;
  return story("top", "Your top", `My top ${tracks.length} of ${title}: ${tracks.map((t) => t.title).join(", ")}`, data, async (sheet) => {
    await sheet.background(cover);
    const many = tracks.length > 3;
    const size = many ? 380 : 460;
    const y = ofTheWeek ? TOP + 90 : TOP + 40;
    if (ofTheWeek) sheet.badge("Album of the week", TOP + 26);
    await sheet.cover(cover, MIDDLE - size / 2, y, size);
    sheet.text(`My top ${tracks.length}`, { y: y + size + 140, size: 120 });
    sheet.text(by ? `${title} · ${by}` : title, { y: sheet.last + 70, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    sheet.songs(tracks, sheet.last + 60, BOTTOM);
  });
}

/** My two favourites, without saying which comes first: those who see it answer. */
export function duelStory(data: { title: string; isAlbum: boolean; cover: string | null; pair: [Song, Song] }): Story {
  const { title, isAlbum, cover, pair } = data;
  return story("duel", "A duel", `Which would you pick: ${pair[0].title} or ${pair[1].title}?`, data, async (sheet) => {
    await sheet.background(cover);
    await sheet.cover(cover, MIDDLE - 200, TOP + 30, 400);
    sheet.text("Which would you pick?", { y: TOP + 590, size: 112, lines: 2 });
    sheet.text(`My two favourites of ${title}`, { y: sheet.last + 76, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    // Always in the same order for the same two, which does not tell mine.
    const sides = [...pair].sort((a, b) => a.track_id - b.track_id);
    const height = 190;
    const top = Math.max(sheet.last + 90, 1130);
    for (const [i, song] of sides.entries()) {
      // In an album, both have the same cover: a letter tells them apart.
      await sheet.choice(top + i * (height + 60), height, short(song.title), isAlbum || !song.cover_url ? "AB"[i]! : song.cover_url, [PURPLE, ORANGE][i]!);
    }
    sheet.disc(MIDDLE, top + height + 30, 62, "or");
  });
}

/** A record just earned. */
export function recordStory(data: { record: RecordName; skin: string | null; ranking: number; title: string; cover: string | null }): Story {
  const { record, skin, ranking, title, cover } = data;
  const { rounds } = RECORDS.find((r) => r.name === record)!;
  const [, , metal, light] = RAMPS[record];
  return story(
    "record",
    "Your record",
    `${record} record on ${title}`,
    data,
    async (sheet) => {
      await sheet.background(cover);
      sheet.rays(MIDDLE, 720, 980, metal);
      await sheet.record(record, skin, ranking, MIDDLE, 720, 640);
      sheet.text(`${record[0]!.toUpperCase()}${record.slice(1)} record`, { y: 1230, size: 136, colour: light, glow: true });
      sheet.text(title, { y: 1340, size: 72, lines: 2 });
      sheet.text(`Every track has played ${rounds} duels`, { y: sheet.last + 76, size: 44, font: PLAIN, colour: GREY });
    },
    "What about you?",
  );
}

/** The songs at the top of one's profile. */
export function favouritesStory(data: { tracks: (Song & Pick<Track, "artist">)[] }): Story {
  const tracks = data.tracks.slice(0, 5);
  return story(
    "favourites",
    "Favourites",
    `My favourite songs: ${tracks.map((t) => t.title).join(", ")}`,
    data,
    async (sheet) => {
      const [first, ...others] = tracks;
      await sheet.background(first!.cover_url);
      sheet.text(tracks.length === 5 ? "My five favourites" : "My favourites", { y: TOP + 110, size: 104 });
      await sheet.cover(first!.cover_url, MIDDLE - 250, TOP + 180, 500);
      sheet.number(1, MIDDLE - 250 + 44, TOP + 180 + 500 - 44);
      sheet.text(short(first!.title), { y: TOP + 790, size: 76 });
      sheet.text(first!.artist, { y: sheet.last + 62, size: 44, font: PLAIN, colour: GREY });
      const gap = 32;
      const size = (ROOM - gap * 3) / 4;
      const left = MIDDLE - (others.length * (size + gap) - gap) / 2;
      await Promise.all(
        others.map(async (song, i) => {
          const x = left + i * (size + gap);
          await sheet.cover(song.cover_url, x, 1200, size);
          sheet.number(i + 2, x + 34, 1200 + size - 34, 0.7);
          sheet.text(short(song.title), { x: x + size / 2, y: 1200 + size + 56, size: 36, width: size + 16, lines: 2, shrink: false });
        }),
      );
    },
    "What about you?",
  );
}

/** Where my taste stands between mainstream and niche. */
export function tasteStory(data: { me: Someone; rarity: number; sentence: string }): Story {
  const { me, rarity, sentence } = data;
  return story(
    "taste",
    "Your taste",
    `${rarityVerdict(rarity)}. ${sentence}`,
    data,
    async (sheet) => {
      await sheet.background(null);
      sheet.text("My taste in music", { y: 560, size: 52, font: PLAIN, colour: GREY });
      sheet.text(rarityVerdict(rarity), { y: 720, size: 150, lines: 3, colour: WHITE });
      const y = Math.max(sheet.last + 330, 1130);
      const [left, right] = [SIDES + 70, WIDTH - SIDES - 70];
      const x = left + (right - left) * alongLine(rarity);
      sheet.crowd(left, right, y, x);
      await sheet.avatar(me, x, y, 200);
      sheet.text("Mainstream", { x: SIDES, y: y + 200, size: 42, font: PLAIN, colour: GREY, align: "left" });
      sheet.text("Niche", { x: WIDTH - SIDES, y: y + 200, size: 42, font: PLAIN, colour: GREY, align: "right" });
      sheet.text(sentence, { y: y + 340, size: 62, lines: 2, colour: LILAC });
    },
    "What about you?",
  );
}

/** Everyone who answered a link, the closest to me first. */
export function groupStory(data: { title: string; cover: string | null; people: (Someone & { compatibility: number })[]; divides: string | null }): Story {
  const { title, cover, divides } = data;
  const people = data.people.slice(0, 5);
  return story("group", "The group", `Who agrees with me on ${title}: ${people.map((p) => `${p.username} ${percent(p.compatibility)}`).join(", ")}`, data, async (sheet) => {
    await sheet.background(cover);
    sheet.text("Who agrees with me?", { y: TOP + 150, size: 104, lines: 2 });
    sheet.text(`On ${title}`, { y: sheet.last + 76, size: 44, font: PLAIN, colour: GREY, lines: 2 });
    const from = sheet.last + 70;
    const to = divides ? BOTTOM - 230 : BOTTOM;
    const row = Math.min(176, (to - from) / people.length);
    await Promise.all(
      people.map(async (person, i) => {
        const y = from + (i + 0.5) * row;
        const size = Math.min(120, row - 36);
        if (i === 0) sheet.card(y - row / 2 + 6, row - 12, LILAC_CARD);
        await sheet.avatar(person, SIDES + 36 + size / 2, y, size);
        sheet.text(person.username, { x: SIDES + 72 + size, y: y + 19, size: 54, align: "left", width: ROOM - size - 330, shrink: false });
        sheet.text(percent(person.compatibility), { x: WIDTH - SIDES - 36, y: y + 28, size: 80, align: "right", colour: i === 0 ? LILAC : WHITE });
      }),
    );
    if (divides) await sheet.tile(BOTTOM - 200, 200, cover, "What divides us", short(divides));
  });
}

/** A skin of the eyes just earned: `drawing` is their SVG, at rest. */
export function eyesStory(data: { title: string; how: string; drawing: string }): Story {
  const { title, how, drawing } = data;
  return story(
    "eyes",
    "Your eyes",
    `New eyes on Choosy: ${title}. ${how}`,
    { title, how },
    async (sheet) => {
      await sheet.background(null);
      sheet.rays(MIDDLE, 800, 1000, PURPLE);
      await sheet.svg(drawing, MIDDLE, 800, 860);
      sheet.badge("New eyes", 1190);
      sheet.text(title, { y: 1370, size: 150, colour: WHITE, glow: true });
      sheet.text(how, { y: sheet.last + 90, size: 46, font: PLAIN, colour: GREY, lines: 2 });
    },
    "What about you?",
  );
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
  sheet.grain();
  sheet.logo(MIDDLE, 186, 66);
  sheet.pill(question, host, 1672);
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
  /** Smaller when it does not fit; otherwise cut at once, for a column of names of one size. */
  shrink?: boolean;
  /** A halo of its own colour, for the figure that tells everything. */
  glow?: boolean;
}

class Sheet {
  /** The baseline of the last line written. */
  last = 0;
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  text(text: string, { y, x = MIDDLE, size, font = DISPLAY, colour = WHITE, align = "center", width = ROOM, lines = 1, shrink = true, glow = false }: TextOptions) {
    const { ctx } = this;
    let scale = size;
    let fitted: string[];
    for (; ; scale -= 4) {
      ctx.font = font.replace("{}", `${scale}px`);
      // Large letters look better closer together. Not every browser can: they are then as usual.
      ctx.letterSpacing = font === DISPLAY ? `${-Math.round(scale * 0.025)}px` : "0px";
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
      if (!shrink || scale <= (size * 2) / 3) {
        const rest = fitted.slice(lines - 1).join(" ");
        fitted = [...fitted.slice(0, lines - 1), cut(rest, width, (part) => ctx.measureText(part).width)];
        break;
      }
    }
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.save();
    if (glow) {
      ctx.shadowColor = `${colour}88`;
      ctx.shadowBlur = scale * 0.35;
    } else {
      // Enough to lift the letters from a light cover, too little to be seen.
      ctx.shadowColor = "rgb(0 0 0 / 0.35)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 4;
    }
    fitted.forEach((part, i) => ctx.fillText(part, x, y + i * scale * 1.08));
    ctx.restore();
    ctx.letterSpacing = "0px";
    this.last = y + (fitted.length - 1) * scale * 1.08;
  }

  /** The colours of a cover, out of focus and deeper, on the page of the app. `filter: blur` does not exist in Safari: growing a tiny image does it. */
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
      ctx.drawImage(blurred, (WIDTH - HEIGHT) / 2, 0, HEIGHT, HEIGHT);
      // Out of focus, colours turn grey: they get back what they lost, then go darker without losing their hue.
      ctx.globalCompositeOperation = "saturation";
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = "hsl(0 100% 50%)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgb(120 112 130)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.globalCompositeOperation = "source-over";
      // A cover without colours, black or white, still has those of the app.
      this.glow(0, 0, 900, PLUM, 0.18);
      this.glow(WIDTH, HEIGHT * 0.75, 900, PLUM, 0.15);
    } else {
      this.glow(MIDDLE, 280, 1300, PLUM, 0.85);
      this.glow(WIDTH, HEIGHT * 0.8, 1000, PLUM, 0.55);
      this.glow(0, HEIGHT * 0.6, 700, "#2a1366", 0.6);
    }
    // White text has to stand out on any cover, most of all at the bottom, under the buttons of the apps.
    const shade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    shade.addColorStop(0, "rgb(15 13 19 / 0.35)");
    shade.addColorStop(0.5, "rgb(15 13 19 / 0.2)");
    shade.addColorStop(1, "rgb(15 13 19 / 0.75)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const edges = ctx.createRadialGradient(MIDDLE, HEIGHT * 0.45, WIDTH * 0.45, MIDDLE, HEIGHT * 0.45, HEIGHT * 0.75);
    edges.addColorStop(0, "rgb(15 13 19 / 0)");
    edges.addColorStop(1, "rgb(15 13 19 / 0.55)");
    ctx.fillStyle = edges;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  /** A fine grain over everything, as on paper: flat colours look cheap once printed on a screen. */
  grain() {
    const { ctx } = this;
    const tile = document.createElement("canvas");
    [tile.width, tile.height] = [192, 192];
    const pixels = tile.getContext("2d")!;
    const noise = pixels.createImageData(192, 192);
    const random = dice(7);
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = random() * 255;
      noise.data.set([v, v, v, 255], i);
    }
    pixels.putImageData(noise, 0, 0);
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  async cover(src: string | null, x: number, y: number, size: number, shadow = true) {
    const { ctx } = this;
    const image = await picture(src);
    (shadow ? this.shadowed.bind(this) : (draw: () => void) => draw())(() => {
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

  /** A numbered list, spread over the room there is: the first one stands out. */
  songs(tracks: Song[], from: number, to: number) {
    const row = Math.min(140, (to - from) / tracks.length);
    const top = from + (to - from - row * tracks.length) / 2;
    tracks.forEach(({ title }, i) => {
      const y = top + i * row;
      this.card(y, row - 16, i === 0 ? LILAC_CARD : CARD);
      const middle = y + (row - 16) / 2;
      this.text(String(i + 1), { x: SIDES + 70, y: middle + 26, size: 72, colour: LILAC });
      this.text(short(title), { x: SIDES + 136, y: middle + 18, size: 52, align: "left", width: ROOM - 180, shrink: false });
    });
  }

  card(y: number, height: number, fill = CARD, x = SIDES, width = ROOM) {
    const { ctx } = this;
    ctx.fillStyle = fill;
    this.rounded(x, y, width, height, Math.min(44, height / 2));
    ctx.fill();
    ctx.strokeStyle = "rgb(255 255 255 / 0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** A card with a cover on the left: a small title over a large one. */
  async tile(y: number, height: number, cover: string | null, label: string, title: string) {
    this.card(y, height);
    const size = height - 48;
    await this.cover(cover, SIDES + 24, y + 24, size, false);
    const x = SIDES + size + 64;
    this.text(label, { x, y: y + height / 2 - 14, size: 38, font: PLAIN, colour: GREY, align: "left", width: ROOM - size - 100 });
    this.text(title, { x, y: y + height / 2 + 56, size: 62, align: "left", width: ROOM - size - 100, shrink: false });
  }

  /** One of the answers of a question: a cover, or a letter in a colour, and a title. */
  async choice(y: number, height: number, title: string, picture: string, colour: string) {
    const { ctx } = this;
    this.card(y, height);
    const size = height - 40;
    if (picture.length === 1) {
      ctx.fillStyle = colour;
      this.rounded(SIDES + 20, y + 20, size, size, 30);
      ctx.fill();
      this.text(picture, { x: SIDES + 20 + size / 2, y: y + 20 + size * 0.7, size: size * 0.6 });
    } else await this.cover(picture, SIDES + 20, y + 20, size, false);
    this.text(title, { x: SIDES + size + 64, y: y + height / 2 + 24, size: 68, align: "left", width: ROOM - size - 110, shrink: false });
  }

  /** A label in a pill, around its middle. */
  badge(text: string, y: number) {
    const { ctx } = this;
    ctx.font = PLAIN.replace("{}", "40px");
    const width = ctx.measureText(text).width + 72;
    ctx.fillStyle = "rgb(162 56 255 / 0.3)";
    this.rounded(MIDDLE - width / 2, y - 36, width, 72, 36);
    ctx.fill();
    ctx.strokeStyle = "rgb(199 139 255 / 0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    this.text(text, { y: y + 14, size: 40, font: PLAIN, colour: "#ead6ff" });
  }

  /** A rank on a cover. */
  number(rank: number, x: number, y: number, scale = 1) {
    const { ctx } = this;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, 40 * scale, 0, TURN);
    ctx.fill();
    this.text(String(rank), { x, y: y + 18 * scale, size: 52 * scale, colour: WHITE });
  }

  /** An SVG drawn in the app, in the middle of `x`, `y`. */
  async svg(markup: string, x: number, y: number, width: number) {
    const image = await picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
    if (!image) return;
    const height = (width * image.height) / image.width;
    this.shadowed(() => this.ctx.drawImage(image, x - width / 2, y - height / 2, width, height));
  }

  disc(x: number, y: number, radius: number, word: string) {
    const { ctx } = this;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TURN);
    ctx.fill();
    ctx.strokeStyle = "rgb(255 255 255 / 0.15)";
    ctx.lineWidth = 3;
    ctx.stroke();
    this.text(word, { x, y: y + 16, size: 52 });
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
    light.addColorStop(0, `${colour}44`);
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
      ctx.fillStyle = Math.abs(x - mine) < 110 ? LILAC : "rgb(255 255 255 / 0.2)";
      this.rounded(x - 5, y - height / 2, 10, height, 5);
      ctx.fill();
    }
  }

  /** What to do for those who see the image: a question, then where. */
  pill(question: string, host: string, y: number) {
    const { ctx } = this;
    const [asked, where] = [PLAIN.replace("{}", "42px").replace("600", "500"), PLAIN.replace("{}", "42px").replace("600", "700")];
    ctx.font = asked;
    const first = ctx.measureText(`${question} `).width;
    ctx.font = where;
    const second = ctx.measureText(host).width;
    const width = first + second + 104;
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / 0.35)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = WHITE;
    this.rounded(MIDDLE - width / 2, y - 60, width, 96, 48);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = "#5b5563";
    ctx.font = asked;
    ctx.fillText(`${question} `, MIDDLE - width / 2 + 52, y + 2);
    ctx.fillStyle = INK;
    ctx.font = where;
    ctx.fillText(host, MIDDLE - width / 2 + 52 + first, y + 2);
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
