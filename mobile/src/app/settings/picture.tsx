import { COLOURINGS, MOTIFS } from "@choosy/shared/account-picture";
import { api, type User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { MOTIF_NAMES, PALETTE_NAMES, PALETTES, randomDesign, writeDesign, type Design } from "@choosy/shared/pixel-avatar";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { useDrawing } from "@choosy/shared/use-drawing";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useRoom } from "@/design/room";
import { Button, LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { FormSheet } from "@/design/form-sheet";
import { Halves } from "@/design/halves";
import { Icon, type IconName } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { goBack } from "@/pages/go-home";

export default function Picture() {
  const { data: me } = useMe();
  return me ? <Draw me={me} /> : null;
}

const GAP = 10;
/** On a line. */
const PATTERNS = 5;
const COLOURS = 7;
const rows = (among: readonly unknown[], across: number, size: number) => Math.ceil(among.length / across) * (size + GAP) - GAP;

/** Another drawing. */
function Draw({ me }: { me: User }) {
  const router = useRouter();
  const width = useRoom();
  const { design, code, isChanged, draw: change, said, copied, paste } = useDrawing(me);
  const [shown, setShown] = useState<"pattern" | "colours">("pattern");
  const save = useProfileMutation(() => api.chooseAvatar(code));
  const draw = (to: Partial<Design>) => {
    feel.touch();
    change(to);
  };
  const copy = async () => {
    if (!(await Clipboard.setStringAsync(code).catch(() => false))) return;
    feel.touch();
    copied();
  };
  const spoken = said && (said.by === "copy" ? `${t("Copied")}: ${said.text}` : said.text);
  useEffect(() => {
    if (spoken) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);
  const bringBack = async () => {
    feel.touch();
    // Refused by the person, what it holds reads as empty.
    const text = await Clipboard.getStringAsync().catch(() => "");
    paste(text || ((await Clipboard.hasStringAsync().catch(() => false)) ? null : ""));
  };
  const drawn = { user_id: me.user_id, avatar_design: code };
  const sized = (count: number) => Math.floor((width - 2 * SIDE - (count - 1) * GAP) / count);
  const pattern = Math.min(sized(PATTERNS), 72);
  const colour = Math.min(sized(COLOURS), 44);
  return (
    <FormSheet title={t("My picture")}>
      <View style={styles.now}>
        <Face person={drawn} size={124} />
        <View style={styles.actions}>
          <LittleButton title={t("Surprise me")} kind="calm" onPress={() => draw(randomDesign())} />
          <Little icon="copy" label={t("Copy the code")} said={said?.by === "copy" ? said : null} onPress={() => void copy()} />
          <Little icon="paste" label={t("Paste a code")} said={said?.by === "paste" ? said : null} onPress={() => void bringBack()} />
        </View>
      </View>
      <View style={styles.wide}>
        <Halves among={{ pattern: t("Pattern"), colours: t("Colours") }} value={shown} onChange={setShown} />
      </View>
      <View style={[styles.stage, { height: Math.max(rows(MOTIF_NAMES, PATTERNS, pattern), rows(PALETTE_NAMES, COLOURS, colour)) }]}>
        {shown === "pattern" ? (
          <View accessibilityRole="radiogroup" accessibilityLabel={t("Pattern")} style={styles.choices}>
            {MOTIF_NAMES.map((motif) => (
              <Choice key={motif} label={t(MOTIFS[motif])} size={pattern} isOn={design.motif === motif} onPress={() => draw({ motif })}>
                <Face person={{ ...drawn, avatar_design: writeDesign({ ...design, motif }) }} size={pattern - 10} />
              </Choice>
            ))}
          </View>
        ) : (
          <View accessibilityRole="radiogroup" accessibilityLabel={t("Colours")} style={styles.choices}>
            {PALETTE_NAMES.map((palette) => (
              <Choice key={palette} label={t(COLOURINGS[palette])} size={colour} isOn={design.palette === palette} onPress={() => draw({ palette })}>
                <View style={[styles.stripes, { width: colour - 10, height: colour - 10 }]}>
                  {PALETTES[palette].map((one) => (
                    <View key={one} style={{ flex: 1, backgroundColor: one }} />
                  ))}
                </View>
              </Choice>
            ))}
          </View>
        )}
      </View>
      {save.error && <Words style={styles.error}>{save.error.message}</Words>}
      <Button title={t("Save")} isBusy={save.isPending} isOff={!isChanged} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
  );
}

/** What it did shows in a bubble over it. */
function Little({ icon, label, said, onPress }: { icon: IconName; label: string; said: ReturnType<typeof useDrawing>["said"]; onPress: () => void }) {
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.little, pressed && styles.pressed]}>
        <Icon name={said?.isDone ? "check" : icon} size={20} />
      </Pressable>
      {said && (
        <Animated.View key={said.text} entering={FadeIn.duration(120)} exiting={FadeOut.duration(160)} pointerEvents="none" style={styles.bubble}>
          <Words kind="small" numberOfLines={1} style={styles.said}>
            {said.text}
          </Words>
          <View style={styles.point} />
        </Animated.View>
      )}
    </View>
  );
}

function Choice({ label, size, isOn, onPress, children }: { label: string; size: number; isOn: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: isOn }} onPress={onPress} hitSlop={GAP / 2} style={[styles.choice, { width: size, height: size, borderRadius: size / 2 }, isOn && styles.on]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  now: { alignItems: "center", gap: 16, paddingBottom: 4 },
  actions: { flexDirection: "row", gap: 10 },
  little: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.line },
  // Over the picture, from the right edge of its button: a long code stays on the screen.
  bubble: { position: "absolute", right: 0, bottom: 50, width: 260, alignItems: "flex-end" },
  said: { overflow: "hidden", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, fontWeight: "600", color: colors.page, backgroundColor: colors.text },
  point: { position: "absolute", right: 15, bottom: -4, width: 10, height: 10, borderRadius: 2, backgroundColor: colors.text, transform: [{ rotate: "45deg" }] },
  wide: { marginHorizontal: -SIDE },
  stage: { justifyContent: "center" },
  pressed: { opacity: 0.6 },
  choices: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: GAP },
  choice: { alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: "transparent" },
  on: { borderColor: colors.text },
  stripes: { flexDirection: "row", borderRadius: 99, overflow: "hidden", transform: [{ rotate: "45deg" }] },
  error: { color: colors.danger },
});
