import { Link, type Href } from "expo-router";
import type { ReactElement } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import type { Choice } from "@/design/menu";
import { ahead } from "@/device/ahead";

interface HeldProps {
  href: Href;
  choices: Choice[];
  /** Above them: what it is, when nothing on it says so. */
  title?: string;
  style?: StyleProp<ViewStyle>;
  /** Something that answers a touch: it opens `href`. */
  children: ReactElement;
}

/** A touch opens it; held, it rises and the menu of the system says what can be done with it. The same choices are always behind a button somewhere. */
export function Held({ href, choices, title, style, children }: HeldProps) {
  return (
    <View style={style} onTouchStart={() => ahead.to(href)}>
      <Link href={href} asChild>
        <Link.Trigger>{children}</Link.Trigger>
        <Link.Menu title={title}>
          {choices.map(({ title, symbol, isDangerous, isOff, onPress }) => (
            <Link.MenuAction key={title} icon={symbol} destructive={isDangerous} disabled={isOff} onPress={onPress}>
              {title}
            </Link.MenuAction>
          ))}
        </Link.Menu>
      </Link>
    </View>
  );
}
