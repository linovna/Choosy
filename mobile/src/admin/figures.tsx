import { changeOf, FIGURES } from "@choosy/shared/admin";
import type { AdminFigure, AdminFigureName } from "@choosy/shared/api";
import { compact, percent } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { Line } from "@/design/group";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** "+12%, 340 before". */
function sayChange(figure: AdminFigure, isShare: boolean) {
  const change = changeOf(figure, isShare);
  if (change === null || figure.before === null) return "Nothing to compare with";
  const past = `${isShare ? percent(figure.before) : compact(figure.before)} before`;
  if (change === 0) return past;
  const unit = isShare ? (Math.abs(change) === 1 ? " point" : " points") : "%";
  return `${change > 0 ? "+" : "−"}${compact(Math.abs(change))}${unit}, ${past}`;
}

interface FigureLineProps {
  name: AdminFigureName;
  /** With the period before, or alone. */
  figure: AdminFigure | number;
  /** A part of the whole, 0 to 1. */
  isShare?: boolean;
  detail?: string;
}

/** A figure, how it moved, and behind a touch its days. */
export function FigureLine({ name, figure, isShare = false, detail }: FigureLineProps) {
  const router = useRouter();
  const isAlone = typeof figure === "number";
  const now = isAlone ? figure : figure.now;
  const change = isAlone ? 0 : changeOf(figure, isShare);
  return (
    <Line
      title={FIGURES[name].name}
      detail={isAlone ? detail : sayChange(figure, isShare)}
      after={
        <View style={styles.end}>
          {!!change && <Icon name={change > 0 ? "rose" : "fell"} size={16} color={change > 0 ? colors.rose : colors.fell} />}
          <Words kind="heading" style={styles.figure}>
            {now === null ? "–" : isShare ? percent(now) : compact(now)}
          </Words>
          <Icon name="next" size={18} color={colors.quiet} />
        </View>
      }
      onPress={() => router.push({ pathname: "/admin/figure/[name]", params: { name } })}
    />
  );
}

const styles = StyleSheet.create({
  end: { flexDirection: "row", alignItems: "center", gap: 6 },
  figure: { fontSize: 22, lineHeight: 26 },
});
