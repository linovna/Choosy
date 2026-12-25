import { useId } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { colors } from "@/design/theme";

interface FadeProps {
  /** Where the colour is whole, from the top; it is gone at the other end. */
  from: number;
  to: number;
  color?: string;
  /** From left to right instead. */
  isAcross?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A ground that goes little by little, for what passes behind a bar or a button. `from` above `to`: it is whole at the bottom. */
export function Fade({ from, to, color = colors.page, isAcross = false, style }: FadeProps) {
  const id = useId();
  return (
    <Svg style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} {...(isAcross ? { x1: from, y1: 0, x2: to, y2: 0 } : { x1: 0, y1: from, x2: 0, y2: to })}>
          <Stop offset={0} stopColor={color} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
