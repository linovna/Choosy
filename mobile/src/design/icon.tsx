import { DEEZER_LOGO } from "@choosy/shared/deezer-logo";
import { DUEL_SIGN } from "@choosy/shared/duel-sign";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors } from "@/design/theme";

type Shape = string | { circle: [x: number, y: number, r: number] } | { rect: [x: number, y: number, width: number, height: number, round: number] } | { thick: string } | { filled: string };

/** Drawn on 24 by 24, in one line, except a logo. */
const ICONS = {
  home: ["M4 11.5 12 4l8 7.500V20h-5.500v-5h-5v5H4z"],
  music: ["M5 4v16M10 4v16M14.500 4.600l4.700 15"],
  search: [{ circle: [11, 11, 6.5] }, "m16 16 4.500 4.500"],
  world: [{ circle: [12, 12, 8.5] }, "M3.500 12h17M12 3.500c2.600 2.400 3.700 5.200 3.700 8.500s-1.100 6.100-3.700 8.500c-2.600-2.400-3.700-5.200-3.700-8.500s1.100-6.100 3.700-8.500z"],
  people: [{ circle: [9, 8.5, 3.5] }, "M2.500 20c.4-4 2.900-6 6.500-6s6.100 2 6.500 6M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.600 3.500 5.500"],
  send: ["M12 15V4M8 7.500 12 3.500l4 4M6 11.500H5V20h14v-8.500h-1"],
  down: ["m6 9 6 6 6-6"],
  pencil: ["M5 19l1-4.200L16 4.800a1.800 1.800 0 0 1 2.600 0l.6.6a1.800 1.800 0 0 1 0 2.600L9.200 18z"],
  back: ["m15 5-7 7 7 7"],
  copy: [{ rect: [8.5, 8.5, 11.5, 11.5, 2.5] }, "M5.500 15.500a1.800 1.800 0 0 1-1.500-1.800V5.800A1.800 1.800 0 0 1 5.800 4h7.900a1.800 1.800 0 0 1 1.800 1.500"],
  paste: ["M7.500 5H6a2 2 0 0 0-2 2v10.500a2 2 0 0 0 2 2h2.500M14.500 5H16a2 2 0 0 1 2 2v.8", { rect: [7.5, 3, 7, 4, 1.5] }, { rect: [11.5, 10.8, 9, 10.2, 2.2] }],
  link: ["M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"],
  next: ["m9 5 7 7-7 7"],
  gear: ["M4 7h9M17 7h3M4 17h3M11 17h9", { circle: [15, 7, 2] }, { circle: [9, 17, 2] }],
  /** The settings, as other apps draw them. */
  cog: [{ circle: [12, 12, 2.8] }, "M10.16 5.35L10.44 2.93L13.56 2.93L13.84 5.35L15.40 6.00L17.31 4.49L19.51 6.69L18.00 8.60L18.65 10.16L21.07 10.44L21.07 13.56L18.65 13.84L18.00 15.40L19.51 17.31L17.31 19.51L15.40 18.00L13.84 18.65L13.56 21.07L10.44 21.07L10.16 18.65L8.60 18.00L6.69 19.51L4.49 17.31L6.00 15.40L5.35 13.84L2.93 13.56L2.93 10.44L5.35 10.16L6.00 8.60L4.49 6.69L6.69 4.49L8.60 6.00z"],
  lock: [{ rect: [5, 10.5, 14, 9.5, 2.5] }, "M8 10.500V8a4 4 0 0 1 8 0v2.500"],
  plus: ["M12 5v14M5 12h14"],
  covers: ["M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z"],
  rows: ["M4 6.500h3M4 12h3M4 17.500h3M10.500 6.500H20M10.500 12H20M10.500 17.500H20"],
  cross: ["m6.500 6.500 11 11M17.500 6.500l-11 11"],
  check: ["m5 12.500 4.500 4.500L19 7.500"],
  order: ["M8 5v14M4.500 15.500 8 19l3.500-3.500M16 19V5M12.500 8.500 16 5l3.500 3.500"],
  rose: ["M12 20V4M5 11l7-7 7 7"],
  fell: ["M12 4v16M5 13l7 7 7-7"],
  duel: [{ filled: DUEL_SIGN.full }, DUEL_SIGN.full, DUEL_SIGN.empty],
  shuffle: ["M16 4h4v4M20 4L4 20M16 20h4v-4M20 20l-5.500-5.500M4 4l5.500 5.500"],
  chart: ["M4 4v16h16M7.500 15.500l3.500-5 3.500 3L20 6"],
  eye: ["M2.500 12c2.300-4.200 5.500-6.300 9.500-6.300s7.200 2.100 9.500 6.300c-2.300 4.200-5.500 6.300-9.500 6.300S4.800 16.200 2.500 12z", { circle: [12, 12, 2.8] }],
  /** The figures of a ranking. */
  figures: ["M9.500 4.500l-2 15M16.500 4.500l-2 15M4.500 9.500h15.500M4 14.500h15.500"],
  idea: ["M9.500 17c0-2.200-3.500-3.300-3.500-7.200a6 6 0 0 1 12 0c0 3.900-3.500 5-3.500 7.200zM10.500 20.500h3"],
  question: [{ circle: [12, 12, 8.5] }, "M9.500 9.800a2.500 2.500 0 1 1 3.700 2.200c-.8.450-1.200.9-1.200 1.700", { thick: "M12 16.700h.01" }],
  /** Going out of one's account. */
  leave: ["M13 4.500H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h6M10.500 12H20M16.500 8.500 20 12l-3.500 3.500"],
  /** One of a few: a menu opens. */
  choose: ["m8 9.500 4-4 4 4M8 14.500l4 4 4-4"],
  bell: ["M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"],
  story: [{ rect: [6.5, 3.5, 11, 17, 2.5] }, "M12 9v6M9 12h6"],
  out: ["M13 5h6v6M19 5l-8.500 8.500M17 14v5H5V7h5"],
  bin: ["M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"],
  sort: ["M4 7h16M7 12h10M10 17h4"],
  undo: ["M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3"],
  equal: ["M6 9.500h12M6 14.500h12"],
  play: [{ filled: "M8 4.800v14.400a.8.8 0 0 0 1.200.7l11.600-7.200a.8.8 0 0 0 0-1.400L9.200 4.100a.8.8 0 0 0-1.200.7z" }],
  pause: [{ filled: "M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" }],
  skip: ["m6 6 7 6-7 6zM17.500 6v12"],
  add: [{ circle: [9, 8.5, 3.5] }, "M2.500 20c.4-4 2.900-6 6.500-6s6.100 2 6.500 6M19 6v6M16 9h6"],
  /** `add`, once it is asked. */
  asked: [{ circle: [9, 8.5, 3.5] }, "M2.500 20c.4-4 2.900-6 6.500-6s6.100 2 6.500 6M15.800 9.300l2.200 2.200 4-4.500"],
  talk: ["M5 5h14v11h-7l-4.500 3.500V16H5z"],
  deezer: [{ filled: DEEZER_LOGO }],
  more: [{ thick: "M6 12h.01M12 12h.01M18 12h.01" }],
} satisfies Record<string, Shape[]>;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 25, color = colors.text, width = 1.9 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] as Shape[]).map((shape, i) => {
        if (typeof shape === "string") return <Path key={i} d={shape} />;
        if ("thick" in shape) return <Path key={i} d={shape.thick} strokeWidth={3} />;
        if ("filled" in shape) return <Path key={i} d={shape.filled} fill={color} stroke="none" />;
        if ("circle" in shape) return <Circle key={i} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} />;
        const [x, y, w, h, round] = shape.rect;
        return <Rect key={i} x={x} y={y} width={w} height={h} rx={round} />;
      })}
    </Svg>
  );
}
