import { useQueries } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { api, type TasteMap, type TasteSquare } from "./api";
import { peopleOf, type Frame, type Someone } from "./taste-map";
import type { Camera, Size } from "./taste-map-camera";

/**
 * Who each dot is comes by squares, like the pictures of a map of the world: the first level has a sample of everyone, and each one after it
 * has three times as many more people, in squares half as wide, asked for only where one looks.
 */

export interface Square {
  level: number;
  people: Someone[];
}

/** From 0 to 1, how much the dots of a level are seen: at 0, the cloud tells how many people there are. */
export function dotsShown(zoom: number, level = 0): number {
  "worklet";
  return Math.min(1, Math.max(0, (zoom / 2 ** level - 1.3) / 0.9));
}

/** Close enough for the dots of the last level, then some more to tell them apart. */
export const closestOf = (levels: number) => Math.max(8, 2 ** (levels + 1));

/** The squares under a view, and a little around it: they are there before one needs them. */
export function squaresIn({ zoom, x, y }: Camera, { place, scale }: Frame, { width, height }: Size, levels: number): TasteSquare[] {
  const middle = place({ x: 0, y: 0 });
  // From the screen to the map, where the first row is the lowest one.
  const across = (pixels: number) => ((pixels - x) / zoom - middle.left * width) / scale;
  const up = (pixels: number) => (middle.top * height - (pixels - y) / zoom) / scale;
  const squares: TasteSquare[] = [];
  for (let level = 0; level < levels && (level === 0 || dotsShown(1.25 * zoom, level) > 0); level++) {
    const side = 2 ** level;
    const at = (value: number) => Math.min(side - 1, Math.max(0, Math.floor(((value + 1) / 2) * side)));
    const [left, right, low, high] = [at(across(-width / 4)), at(across(1.25 * width)), at(up(1.25 * height)), at(up(-height / 4))];
    for (let row = low; row <= high; row++) for (let column = left; column <= right; column++) squares.push({ level, column, row });
  }
  return squares;
}

const FIRST: TasteSquare[] = [{ level: 0, column: 0, row: 0 }];
const keyOf = (squares: TasteSquare[]) => squares.map(({ level, column, row }) => `${level}/${column}/${row}`).join(" ");

/** The people around what is seen. `follow`: to call with the view when it changes. */
export function useSquares({ version, levels }: TasteMap, framed: Frame, size: Size) {
  const [wanted, setWanted] = useState(FIRST);
  const follow = useCallback(
    (camera: Camera) => {
      if (size.width === 0) return;
      const next = squaresIn(camera, framed, size, levels);
      setWanted((before) => (keyOf(before) === keyOf(next) ? before : next));
    },
    [framed, size, levels],
  );
  const squares = useQueries({
    queries: wanted.map((square) => ({
      queryKey: ["taste-dots", version, square.level, square.column, square.row],
      queryFn: async (): Promise<Square> => ({ level: square.level, people: peopleOf(await api.tasteDots(version, square)) }),
      staleTime: 5 * 60_000,
      // What was drawn from a square is kept with it: the same one must come back.
      structuralSharing: false,
    })),
    combine,
  });
  return { squares, follow };
}

const combine = (results: { data?: Square }[]) => results.flatMap(({ data }) => data ?? []);
