import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { Choice } from "@/design/menu";

/** The menu of the system, for tests: all its choices are there at once. */
export function OpenMenu({ label, choices, children }: { label: string; choices: Choice[]; children: ReactNode }) {
  return (
    <View accessibilityLabel={label}>
      {children}
      {choices.map(({ title, isOff, onPress }) => (
        <Pressable key={title} accessibilityRole="menuitem" accessibilityLabel={title} disabled={isOff} onPress={onPress}>
          <Text>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}
