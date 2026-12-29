import { t } from "@choosy/shared/i18n";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/**
 * Where the link of a profile is in the app of Deezer: the four screens one goes through, as they were at the end of 2026, each cut to what
 * matters. Drawn rather than photographed: a real screen shows someone, with their music and the people they write to.
 */
export function DeezerSteps() {
  return (
    <View style={styles.steps}>
      <View style={styles.pair}>
        <Step nb={1} words={t("Touch your picture, at the top left")}>
          <View style={styles.bar}>
            <Target>
              <Someone size={26} />
            </Target>
            <View style={styles.grows} />
            <View style={styles.round} />
          </View>
          <View style={styles.row}>
            {[0, 1, 2, 3].map((n) => (
              <View key={n} style={styles.tile} />
            ))}
          </View>
          <View style={styles.row}>
            {[0, 1, 2, 3].map((n) => (
              <View key={n} style={styles.tile} />
            ))}
          </View>
        </Step>
        <Step nb={2} words={t("Touch the share button, at the top right")}>
          <View style={styles.bar}>
            <View style={styles.round} />
            <View style={styles.grows} />
            <Target>
              <Icon name="send" size={18} />
            </Target>
            <View style={styles.round} />
          </View>
          <View style={styles.bar}>
            <View style={styles.picture}>
              <Someone size={38} isQuiet />
            </View>
            <View style={styles.names}>
              <View style={[styles.line, styles.name]} />
              <View style={[styles.line, styles.followers]} />
            </View>
          </View>
          <View style={styles.outline} />
        </Step>
      </View>
      <View style={styles.pair}>
        <Step nb={3} words={t("Touch “Share link”")}>
          <View style={[styles.sheet, styles.low]}>
            <View style={[styles.line, styles.heading]} />
            <View style={styles.choice}>
              <Icon name="send" size={16} />
              <Words maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={styles.said}>
                {t("Share link")}
              </Words>
            </View>
            <View style={[styles.line, styles.name]} />
            <View style={styles.code} />
          </View>
        </Step>
        <Step nb={4} words={t("Touch “Copy”")}>
          <View style={styles.sheet}>
            <View style={styles.row}>
              {[0, 1, 2, 3].map((n) => (
                <View key={n} style={[styles.tile, styles.app]} />
              ))}
            </View>
            <View style={styles.rule} />
            <View style={styles.row}>
              <View style={styles.first}>
                <Target>
                  <Icon name="copy" size={18} />
                </Target>
                <Words maxFontSizeMultiplier={1} numberOfLines={1} style={styles.under}>
                  {t("Copy")}
                </Words>
              </View>
              {[0, 1, 2].map((n) => (
                <View key={n} style={styles.first}>
                  <View style={[styles.round, styles.other]} />
                </View>
              ))}
            </View>
          </View>
        </Step>
      </View>
    </View>
  );
}

function Step({ nb, words, children }: { nb: number; words: string; children: ReactNode }) {
  return (
    <View style={styles.step} accessible accessibilityLabel={`${nb}. ${words}`}>
      <View style={styles.phone}>{children}</View>
      <Words kind="small" maxFontSizeMultiplier={1.2} style={styles.words}>
        {`${nb}. ${words}`}
      </Words>
    </View>
  );
}

/** What to touch. */
const Target = ({ children }: { children: ReactNode }) => <View style={styles.target}>{children}</View>;

/** A picture of nobody. */
function Someone({ size, isQuiet = false }: { size: number; isQuiet?: boolean }) {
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
  steps: { gap: 14 },
  pair: { flexDirection: "row", gap: 12 },
  step: { flex: 1, gap: 6 },
  phone: { height: 122, padding: 10, gap: 10, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, overflow: "hidden" },
  words: { fontWeight: "600" },
  bar: { flexDirection: "row", alignItems: "center", gap: 6 },
  row: { flexDirection: "row", gap: 6 },
  grows: { flex: 1 },
  round: { width: 28, height: 28, borderRadius: 14, backgroundColor: FAINT },
  target: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  tile: { flex: 1, aspectRatio: 0.72, borderRadius: 5, backgroundColor: FAINT },
  someone: { alignItems: "center", overflow: "hidden" },
  picture: { borderRadius: 19, backgroundColor: FAINT },
  names: { flex: 1, gap: 7 },
  line: { height: 7, borderRadius: 4, backgroundColor: FAINT },
  name: { width: "50%" },
  followers: { width: "80%" },
  outline: { height: 18, borderRadius: 6, borderWidth: 1.5, borderColor: FAINT },
  sheet: { flex: 1, margin: -10, padding: 12, gap: 10, backgroundColor: colors.raised },
  low: { marginTop: 4, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  heading: { alignSelf: "center", width: "40%" },
  choice: { height: 34, marginHorizontal: -4, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, backgroundColor: colors.purple },
  said: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: "600" },
  code: { alignSelf: "center", width: 40, height: 40, borderRadius: 4, backgroundColor: FAINT },
  app: { aspectRatio: 1, borderRadius: 8 },
  rule: { height: 1, backgroundColor: FAINT },
  first: { flex: 1, alignItems: "center", gap: 4 },
  other: { marginTop: 4 },
  under: { width: 56, textAlign: "center", fontSize: 11, lineHeight: 14, fontWeight: "600" },
});
