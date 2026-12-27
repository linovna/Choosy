import { StyleSheet } from "react-native";
import { useRoom } from "@/design/room";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const MOST = 36;
/** A name on two lines is not larger than this: it would weigh more than the face beside it. */
const ON_TWO_LINES = 27;
/** How wide a letter of this font is, for its height. */
const LETTER = 0.56;

/** The name of someone, at the top of their page. `beside`: how wide the face and its gap are. */
export function LargeName({ name, beside = 100 }: { name: string; beside?: number }) {
  const room = useRoom() - 2 * SIDE - beside;
  const fits = (letters: number) => room / (letters * LETTER);
  const word = Math.max(...name.split(" ").map(({ length }) => length));
  const size = Math.round(Math.min(MOST, Math.max(fits(name.length), Math.min(ON_TWO_LINES, fits(word)))));
  return (
    <Words kind="title" style={[styles.name, { fontSize: size, lineHeight: size * 1.12, letterSpacing: -size * 0.025 }]}>
      {name}
    </Words>
  );
}

const styles = StyleSheet.create({ name: { flexShrink: 1 } });
