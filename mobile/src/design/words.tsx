import { StyleSheet, Text, type TextProps } from "react-native";
import { colors, TITLE_FONT } from "@/design/theme";

interface WordsProps extends TextProps {
  /** `title`: the name of a page. `heading`: of a part of it. `strong`: what a line is about. `small`: what goes with it. */
  kind?: "title" | "heading" | "body" | "strong" | "small";
  quiet?: boolean;
}

/** Everything that is written. It grows with the size chosen in the settings of the phone, titles less than the rest. */
export function Words({ kind = "body", quiet = false, style, ...rest }: WordsProps) {
  const isTitle = kind === "title" || kind === "heading";
  return <Text accessibilityRole={isTitle ? "header" : undefined} maxFontSizeMultiplier={isTitle ? 1.2 : 1.5} {...rest} style={[styles[kind], quiet && styles.quiet, style]} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: TITLE_FONT, fontSize: 30, lineHeight: 34, letterSpacing: -0.75, color: colors.text },
  heading: { fontFamily: TITLE_FONT, fontSize: 26, lineHeight: 30, letterSpacing: -0.65, color: colors.text },
  body: { fontSize: 17, lineHeight: 23, color: colors.text },
  strong: { fontSize: 17, lineHeight: 22, fontWeight: "600", color: colors.text },
  small: { fontSize: 14.5, lineHeight: 19, color: colors.text },
  quiet: { color: colors.quiet },
});
