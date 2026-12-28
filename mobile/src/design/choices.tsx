import { t } from "@choosy/shared/i18n";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

interface Picked {
  /** What is chosen now. */
  title: string;
  /** Its whole name, when `title` is shortened. */
  said?: string;
  /** Not what one finds at first. */
  isSet: boolean;
  /** Of its dot. */
  color?: string;
  choices: Choice[];
}

interface ChoicesProps {
  order: Picked;
  /** Which ones; without it, all of them. */
  parts?: Picked;
  inCovers: boolean;
  onLook: () => void;
}

/** Above a long list: in what order, which ones, and as covers or as lines. */
export function Choices({ order, parts, inCovers, onLook }: ChoicesProps) {
  return (
    <View style={styles.choices}>
      <Menu label={t("Order: {label}", { label: order.said ?? order.title })} choices={order.choices}>
        <View style={styles.choice}>
          <Icon name="order" size={19} color={order.isSet ? colors.text : colors.quiet} />
          <Words maxFontSizeMultiplier={1.2} style={[styles.said, order.isSet && styles.set]}>
            {order.title}
          </Words>
        </View>
      </Menu>
      {parts && (
        <Menu label={t("Shown: {said}", { said: parts.said ?? parts.title })} choices={parts.choices}>
          <View style={styles.choice}>
            {parts.color ? <View style={[styles.dot, { backgroundColor: parts.color }]} /> : <Icon name="sort" size={19} color={parts.isSet ? colors.text : colors.quiet} />}
            <Words maxFontSizeMultiplier={1.2} style={[styles.said, parts.isSet && styles.set]}>
              {parts.title}
            </Words>
          </View>
        </Menu>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={inCovers ? t("Show as a list") : t("Show the covers")} onPress={onLook} style={styles.look}>
        <Icon name={inCovers ? "rows" : "covers"} size={22} color={colors.quiet} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: "row", alignItems: "center", gap: 22, height: 44, marginBottom: 6, paddingLeft: 18, paddingRight: 6 },
  choice: { flexDirection: "row", alignItems: "center", gap: 7, height: 44 },
  said: { fontSize: 14, lineHeight: 19, fontWeight: "600", color: colors.quiet },
  set: { color: colors.text },
  dot: { width: 11, height: 11, borderRadius: 6 },
  look: { width: 44, height: 44, marginLeft: "auto", alignItems: "center", justifyContent: "center" },
});
