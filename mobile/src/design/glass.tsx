import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon, type IconName } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { colors } from "@/design/theme";
import { useLessTransparency } from "@/design/use-less-transparency";

const hasGlass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** A piece of glass, as the system draws it. Where there is none, a plain ground. Never less than fully opaque: the glass would go. */
export function Glass({ children, style, moves = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; moves?: boolean }) {
  const isPlain = useLessTransparency();
  if (!hasGlass || isPlain) return <View style={[style, styles.solid]}>{children}</View>;
  return (
    <GlassView glassEffectStyle="regular" colorScheme="dark" isInteractive={moves} style={style}>
      {children}
    </GlassView>
  );
}

export interface GlassButton {
  icon: IconName;
  label: string;
  onPress?: () => void;
  /** Opens this list instead. */
  choices?: Choice[];
}

/** What one can do from the top of a screen: a round for one button, a longer piece for several. */
export function GlassButtons({ buttons }: { buttons: GlassButton[] }) {
  return (
    <Glass style={styles.buttons}>
      {buttons.map(({ icon, label, onPress, choices }) => {
        const style = [styles.button, buttons.length === 1 && styles.alone];
        if (choices) {
          return (
            <Menu key={label} label={label} choices={choices}>
              <View style={style}>
                <Icon name={icon} size={23} />
              </View>
            </Menu>
          );
        }
        return (
          <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={style}>
            <Icon name={icon} size={23} />
          </Pressable>
        );
      })}
    </Glass>
  );
}

const styles = StyleSheet.create({
  solid: { backgroundColor: colors.solidGlass, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth },
  buttons: { flexDirection: "row", height: 44, borderRadius: 22, overflow: "hidden" },
  button: { width: 48, height: 44, alignItems: "center", justifyContent: "center" },
  alone: { width: 44 },
});
