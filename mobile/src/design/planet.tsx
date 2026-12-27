import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Icon } from "@/design/icon";

/** The colours of the map of tastes, from the one below to the one above: where each comes from, and how far it goes, for a size of 1. */
const LIGHTS = [
  { colour: "#8a3bff", x: 0.18, y: 0.84, far: 0.73 },
  { colour: "#1d9bf0", x: 0.92, y: 0.88, far: 0.71 },
  { colour: "#ff7a45", x: 0.78, y: 0.18, far: 0.52 },
];

/** Everyone. */
export function Planet({ size }: { size: number }) {
  const id = useId();
  return (
    <View style={[styles.planet, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 1 1" style={StyleSheet.absoluteFill}>
        <Defs>
          {LIGHTS.map(({ colour, x, y, far }) => (
            <RadialGradient key={colour} id={id + colour.slice(1)} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={far}>
              <Stop offset={0} stopColor={colour} />
              <Stop offset={1} stopColor={colour} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Circle cx={0.5} cy={0.5} r={0.5} fill="#3a1f7a" />
        {LIGHTS.map(({ colour }) => (
          <Circle key={colour} cx={0.5} cy={0.5} r={0.5} fill={`url(#${id}${colour.slice(1)})`} />
        ))}
      </Svg>
      <Icon name="world" size={size * 0.62} />
    </View>
  );
}

const styles = StyleSheet.create({ planet: { alignItems: "center", justifyContent: "center" } });
