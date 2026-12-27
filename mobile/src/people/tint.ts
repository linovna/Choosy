import type { Person } from "@choosy/shared/api";
import { designOf, PALETTES } from "@choosy/shared/pixel-avatar";
import { Skia } from "@shopify/react-native-skia";
import { useQueries, useQuery } from "@tanstack/react-query";
import { colors } from "@/design/theme";
import { pictureAt } from "@/device/site";

const NONE = colors.raised;

/** The colour that a photo has as a whole: the photo in one pixel. */
async function colourOf(url: string): Promise<string> {
  const photo = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(pictureAt(url)));
  const surface = Skia.Surface.Make(1, 1);
  if (!photo || !surface) return NONE;
  const paint = Skia.Paint();
  // Small, then smoothed: one pixel taken as it is would be the colour of one point.
  surface.getCanvas().drawImageRectOptions(photo, { x: 0, y: 0, width: photo.width(), height: photo.height() }, { x: 0, y: 0, width: 1, height: 1 }, 1, 2, paint);
  const [red = 0, green = 0, blue = 0] = surface.makeImageSnapshot().readPixels() ?? [];
  const [high, low] = [Math.max(red, green, blue), Math.min(red, green, blue)];
  // An average is always greyer than what one remembers of a picture.
  const vivid = (value: number) => Math.round(Math.min(255, Math.max(0, low + (value - low) * Math.min(2.2, 110 / Math.max(1, high - low) + 0.6))));
  return `rgb(${vivid(red)}, ${vivid(green)}, ${vivid(blue)})`;
}

const ofPhoto = (url: string | null | undefined) => ({ queryKey: ["tint", url], queryFn: () => colourOf(url!), enabled: !!url, staleTime: Infinity, retry: false });

/** The colour of someone: that of their drawing, or of their photo. */
export function useTint(person: Pick<Person, "user_id" | "avatar_url" | "avatar_design"> | undefined): string {
  const photo = person?.avatar_url;
  const { data } = useQuery(ofPhoto(photo));
  if (!person) return NONE;
  return photo ? (data ?? NONE) : PALETTES[designOf(person).palette][0];
}

const partsOf = (colour: string) => (colour.startsWith("#") ? [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) : colour.match(/\d+/g)!.map(Number));
/** How bright a colour may be under a white sign, out of 255. */
const MOST = 140;

/** A colour that a white sign stands out from. */
function under([red = 0, green = 0, blue = 0]: number[]): string {
  const light = 0.3 * red + 0.59 * green + 0.11 * blue;
  const kept = Math.min(1, MOST / Math.max(1, light));
  return `rgb(${[red, green, blue].map((value) => Math.round(value * kept)).join(", ")})`; // not shown
}

/** The colours of several people, under a white sign. */
export function useColours(people: Pick<Person, "user_id" | "avatar_url" | "avatar_design">[]): string[] {
  const photos = useQueries({ queries: people.map((person) => ofPhoto(person.avatar_url)) });
  return people.map((person, i) => {
    if (person.avatar_url) return under(partsOf(photos[i]!.data ?? NONE));
    const palette = PALETTES[designOf(person).palette];
    const [dark, bright] = [partsOf(palette[0]), partsOf(palette.at(-1)!)];
    return under(dark.map((value, n) => (value + bright[n]!) / 2));
  });
}
