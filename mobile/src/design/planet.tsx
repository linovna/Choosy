import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Icon, type IconName } from "@/design/icon";

/** Where each light comes from, and how far it goes, for a size of 1: from the one below to the one above. */
const PLACES = [
  { x: 0.18, y: 0.84, far: 0.73 },
  { x: 0.92, y: 0.88, far: 0.71 },
  { x: 0.78, y: 0.18, far: 0.52 },
];
/** The colours of the map of tastes. */
const WORLD = ["#8a3bff", "#1d9bf0", "#ff7a45"];

/** A sign, for those too many to have a face, on the lights of their colours. */
function Lit({ icon, ground, lights, size }: { icon: IconName; ground: string; lights: string[]; size: number }) {
  const id = useId();
  return (
    <View style={[styles.lit, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 1 1" style={StyleSheet.absoluteFill}>
        <Defs>
          {lights.map((colour, i) => (
            <RadialGradient key={i} id={`${id}${i}`} gradientUnits="userSpaceOnUse" cx={PLACES[i]!.x} cy={PLACES[i]!.y} r={PLACES[i]!.far}>
              <Stop offset={0} stopColor={colour} />
              <Stop offset={1} stopColor={colour} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Circle cx={0.5} cy={0.5} r={0.5} fill={ground} />
        {lights.map((_, i) => (
          <Circle key={i} cx={0.5} cy={0.5} r={0.5} fill={`url(#${id}${i})`} />
        ))}
      </Svg>
      <Icon name={icon} size={size * 0.62} />
    </View>
  );
}

/** Everyone. */
export const Planet = ({ size }: { size: number }) => <Lit icon="world" ground="#3a1f7a" lights={WORLD} size={size} />;

/** My friends, by the colours of up to four of them: they change with who is there. */
export const FriendsSign = ({ colours: [first = WORLD[0]!, ...others], size }: { colours: string[]; size: number }) => (
  <Lit icon="people" ground={first} lights={others.length > 0 ? others.slice(0, PLACES.length) : ["#ffffff55"]} size={size} />
);

const styles = StyleSheet.create({ lit: { alignItems: "center", justifyContent: "center" } });
