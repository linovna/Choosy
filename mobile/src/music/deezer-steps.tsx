import { t } from "@choosy/shared/i18n";
import type { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/**
 * What to touch in the app of Deezer, as it was at the end of 2026: to send the link of one's profile, or to make this profile public and copy its number, which is on the
 * same page. "public again": the number is not needed any more. All of it
 * shows at once: one has to remember it there, and what goes by one step at a time would have them come back to look.
 * Drawn rather than photographed: a real screen shows someone, with their music and the people they write to.
 */
export function DeezerSteps({ to }: { to: "link" | "public" | "public again" }) {
  const isLink = to === "link";
  // Its settings do not have the same names on both.
  const account = Platform.OS === "ios" ? t("“Account” // in the settings of Deezer") : t("“Manage account” // in the settings of Deezer");
  return (
    <View style={styles.steps}>
      <View style={styles.pair}>
        <Screen nb={1} words={t("Your picture // on Deezer")} said={t("Touch your picture, at the top left")}>
          <View style={styles.bar}>
            <Target>
              <Someone size={26} />
            </Target>
            <View style={styles.grows} />
            <View style={styles.round} />
          </View>
          {[0, 1].map((row) => (
            <View key={row} style={styles.row}>
              {[0, 1, 2].map((n) => (
                <View key={n} style={styles.tile} />
              ))}
            </View>
          ))}
        </Screen>
        <Screen nb={2} words={isLink ? t("The share button") : t("The settings")} said={isLink ? t("Touch the share button, at the top right") : t("Touch the settings, at the top right")}>
          <View style={styles.bar}>
            <View style={styles.round} />
            <View style={styles.grows} />
            {isLink ? (
              <>
                <Target>
                  <Icon name="send" size={20} />
                </Target>
                <View style={styles.round} />
              </>
            ) : (
              <>
                <View style={styles.round} />
                <Target>
                  <Icon name="cog" size={22} />
                </Target>
              </>
            )}
          </View>
          <View style={styles.bar}>
            <View style={styles.picture}>
              <Someone size={42} isQuiet />
            </View>
            <View style={styles.names}>
              <View style={[styles.line, styles.name]} />
              <View style={[styles.line, styles.followers]} />
            </View>
          </View>
        </Screen>
      </View>
      {isLink ? (
        <>
          <Line nb={3} words={t("“Share link”")} />
          <Line nb={4} words={t("Choosy, or “Copy”")} />
        </>
      ) : (
        <>
          <Line nb={3} words={account} />
          <Line nb={4} words={t("Turn off “private mode”")}>
            <View style={styles.switch}>
              <View style={styles.knob} />
            </View>
          </Line>
          {to === "public" && (
            <Line nb={5} words={t("Copy your “ID”")}>
              <Icon name="copy" size={22} color={colors.quiet} />
            </Line>
          )}
        </>
      )}
    </View>
  );
}

function Screen({ nb, words, said, children }: { nb: number; words: string; said: string; children: ReactNode }) {
  return (
    <View style={styles.step} accessible accessibilityLabel={`${nb}. ${said}`}>
      <View style={styles.phone}>{children}</View>
      <View style={styles.under}>
        <Number nb={nb} />
        <Words kind="strong" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.shrinks}>
          {words}
        </Words>
      </View>
    </View>
  );
}

function Line({ nb, words, children }: { nb: number; words: string; children?: ReactNode }) {
  return (
    <View style={styles.choice} accessible accessibilityLabel={`${nb}. ${words}`}>
      <Number nb={nb} />
      <Words kind="strong" maxFontSizeMultiplier={1.2} style={styles.said}>
        {words}
      </Words>
      {children}
    </View>
  );
}

const Number = ({ nb }: { nb: number }) => (
  <View style={styles.number}>
    <Words maxFontSizeMultiplier={1} style={styles.digit}>
      {nb}
    </Words>
  </View>
);

/** What to touch. */
const Target = ({ children }: { children: ReactNode }) => <View style={styles.target}>{children}</View>;

/** A picture of nobody. */
export function Someone({ size, isQuiet = false }: { size: number; isQuiet?: boolean }) {
  const backgroundColor = isQuiet ? colors.quiet : colors.text;
  return (
    <View style={[styles.someone, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={{ width: size * 0.38, height: size * 0.38, borderRadius: size, marginTop: size * 0.14, backgroundColor }} />
      <View style={{ width: size * 0.74, height: size * 0.6, borderRadius: size, marginTop: size * 0.08, backgroundColor }} />
    </View>
  );
}

const FAINT = "rgba(255, 255, 255, 0.16)";
const styles = StyleSheet.create({
  steps: { gap: 10 },
  pair: { flexDirection: "row", gap: 12, paddingBottom: 6 },
  step: { flex: 1, gap: 10 },
  phone: { height: 128, padding: 12, gap: 12, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, overflow: "hidden" },
  under: { flexDirection: "row", alignItems: "center", gap: 8 },
  shrinks: { flexShrink: 1 },
  number: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  digit: { fontSize: 14, lineHeight: 18, fontWeight: "700", color: colors.lilac },
  bar: { flexDirection: "row", alignItems: "center", gap: 7 },
  row: { flexDirection: "row", gap: 8 },
  grows: { flex: 1 },
  round: { width: 28, height: 28, borderRadius: 14, backgroundColor: FAINT },
  target: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  tile: { flex: 1, aspectRatio: 0.9, borderRadius: 6, backgroundColor: FAINT },
  someone: { alignItems: "center", overflow: "hidden" },
  picture: { borderRadius: 21, backgroundColor: FAINT },
  names: { flex: 1, gap: 8 },
  line: { height: 8, borderRadius: 4, backgroundColor: FAINT },
  name: { width: "55%" },
  followers: { width: "85%" },
  choice: { minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: colors.card },
  said: { flex: 1 },
  switch: { width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: colors.empty },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.text },
});
