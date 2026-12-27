import { Button, Divider, Host, Image, Menu as SystemMenu, Rectangle, Text, Toggle } from "@expo/ui/swift-ui";
import { accessibilityLabel, contentShape, disabled, foregroundStyle, shapes } from "@expo/ui/swift-ui/modifiers";
import { Fragment, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

export interface Choice {
  title: string;
  /** What it does, under it. */
  detail?: string;
  /** One of several ways, set or not: the system draws its check, and keeps the others in line with it. */
  isOn?: boolean;
  /** An SF Symbol. */
  symbol?: ComponentProps<typeof Button>["systemImage"];
  isDangerous?: boolean;
  isOff?: boolean;
  /** After a line: another kind of choice. */
  isApart?: boolean;
  onPress: () => void;
}

/** In ms: shorter than it takes to aim at it. */
const SETTLES = 150;

/** The menu of the system, opened by a touch on what is drawn inside. */
export function Menu({ label, choices, children }: { label: string; choices: Choice[]; children: ReactNode }) {
  // It is the heaviest part of a line, and nobody opens the one that flies past, nor before the screen has arrived.
  const [isSettled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLES);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        {children}
      </View>
      {isSettled && (
        <Host style={StyleSheet.absoluteFill} colorScheme="dark">
          <SystemMenu
            modifiers={[accessibilityLabel(label)]}
            // Nothing to see: only its place counts.
            label={<Rectangle modifiers={[foregroundStyle("transparent"), contentShape(shapes.rectangle())]} />}
          >
            {choices.map(({ title, detail, symbol, isOn, isDangerous = false, isOff = false, isApart = false, onPress }) => {
              const inside = [
                <Text key="title">{title}</Text>,
                ...(detail ? [<Text key="detail">{detail}</Text>] : []),
                ...(symbol ? [<Image key="symbol" systemName={symbol} />] : []),
              ];
              return (
                <Fragment key={title}>
                  {isApart && <Divider />}
                  {isOn === undefined ? (
                    <Button role={isDangerous ? "destructive" : "default"} modifiers={[disabled(isOff)]} onPress={onPress}>
                      {inside}
                    </Button>
                  ) : (
                    <Toggle isOn={isOn} modifiers={[disabled(isOff)]} onIsOnChange={onPress}>
                      {inside}
                    </Toggle>
                  )}
                </Fragment>
              );
            })}
          </SystemMenu>
        </Host>
      )}
    </View>
  );
}
