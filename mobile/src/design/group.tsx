import { Children, isValidElement, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Icon, type IconName } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { TILE_CORNER } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Between a group and the edges of the screen. */
const AROUND = 16;
/** What the icons of the lines share: their words start at the same place. */
const ICON = 24;
const GAP = 14;

interface GroupProps {
  title?: string;
  /** Under it: what these lines do, when their names do not say it all. */
  note?: string;
  /** Its lines start with an icon: what parts them starts with their words. */
  hasIcons?: boolean;
  /** `Line`, `SwitchLine` or `ChoiceLine`: each draws something, or a mark would part nothing. */
  children: ReactNode;
}

/** Lines that go together, on one ground: settings, and what one keeps of oneself. */
export function Group({ title, note, hasIcons = false, children }: GroupProps) {
  return (
    <View style={styles.group}>
      {title && (
        <Words accessibilityRole="header" style={styles.title}>
          {title}
        </Words>
      )}
      <View style={styles.ground}>
        {Children.toArray(children).map((line, i) => (
          // Its own key, not its place: a line that comes later would make those under it anew, and lose a press on them.
          <View key={isValidElement(line) ? line.key : i}>
            {i > 0 && <View style={[styles.mark, hasIcons && styles.afterIcons]} />}
            {line}
          </View>
        ))}
      </View>
      {note && (
        <Words kind="small" quiet style={styles.note}>
          {note}
        </Words>
      )}
    </View>
  );
}

interface LookProps {
  icon?: IconName;
  /** In place of the icon: a face, a logo. */
  before?: ReactNode;
  title: string;
  detail?: string;
  /** What is chosen now, at the end of the line. */
  value?: string;
  /** The value is a word or two: with large letters, the title goes on two lines rather than cut it. */
  isWhole?: boolean;
  after?: ReactNode;
  isDangerous?: boolean;
}

function Look({ icon, before, title, detail, value, isWhole = false, after, isDangerous = false }: LookProps) {
  const color = isDangerous ? colors.danger : colors.text;
  return (
    <View style={[styles.line, !!detail && styles.high]}>
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={23} width={1.75} color={color} />
        </View>
      ) : (
        before
      )}
      <View style={value === undefined ? styles.words : styles.shortWords}>
        <Words kind={detail ? "strong" : "body"} style={{ color }}>
          {title}
        </Words>
        {detail && (
          <Words kind="small" quiet>
            {detail}
          </Words>
        )}
      </View>
      {value !== undefined && (
        <Words quiet numberOfLines={1} ellipsizeMode="middle" style={[styles.value, isWhole && styles.whole]}>
          {value}
        </Words>
      )}
      {after}
    </View>
  );
}

interface LineProps extends LookProps {
  /** Without it, the line is only read. */
  onPress?: () => void;
  /** It does something here, rather than open a page. */
  isDeed?: boolean;
}

export function Line({ onPress, isDeed = false, after, ...look }: LineProps) {
  const [isPressed, setPressed] = useState(false);
  if (!onPress) return <Look {...look} after={after} />;
  const { title, detail, value } = look;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, value].filter(Boolean).join(", ")}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={isPressed && styles.pressed}
    >
      <Look {...look} after={after ?? (!isDeed && <Icon name="next" size={18} color={colors.quiet} />)} />
    </Pressable>
  );
}

/** Something that is on or off. */
export function SwitchLine({ isOn, onChange, ...look }: Pick<LookProps, "icon" | "title" | "detail"> & { isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <Look
      {...look}
      // On an iPhone, React Native puts it at the top of its line.
      after={<Switch accessibilityLabel={look.title} accessibilityHint={look.detail} value={isOn} onValueChange={onChange} trackColor={{ true: colors.purple }} style={styles.switch} />}
    />
  );
}

/** One of a few, in the menu of the system: only the one that is chosen shows. */
export function ChoiceLine<T extends string>({ among, chosen, onChange, ...look }: Pick<LookProps, "icon" | "title"> & { among: Record<T, string>; chosen: T; onChange: (chosen: T) => void }) {
  const choices = (Object.entries(among) as [T, string][]).map(([key, title]): Choice => ({ title, isOn: key === chosen, onPress: () => onChange(key) }));
  return (
    <Menu label={`${look.title}, ${among[chosen]}`} choices={choices}>
      <Look {...look} value={among[chosen]} isWhole after={<Icon name="choose" size={18} color={colors.quiet} />} />
    </Menu>
  );
}

const styles = StyleSheet.create({
  group: { paddingBottom: 24, paddingHorizontal: AROUND },
  title: { paddingHorizontal: SIDE, paddingBottom: 9, fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.quiet },
  ground: { borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  mark: { height: StyleSheet.hairlineWidth, marginLeft: SIDE, backgroundColor: colors.line },
  afterIcons: { marginLeft: SIDE + ICON + GAP },
  note: { paddingTop: 10, paddingHorizontal: SIDE },
  line: { flexDirection: "row", alignItems: "center", gap: GAP, minHeight: 56, paddingVertical: 10, paddingHorizontal: SIDE },
  high: { paddingVertical: 14 },
  pressed: { backgroundColor: colors.raised },
  icon: { width: ICON, alignItems: "center" },
  words: { flex: 1, minWidth: 0 },
  shortWords: { flexShrink: 1 },
  value: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 72, textAlign: "right" },
  whole: { flexBasis: "auto", flexShrink: 0 },
  switch: { alignSelf: "center" },
});
