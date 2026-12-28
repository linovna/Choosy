import { COLOURINGS, MOTIFS } from "@choosy/shared/account-picture";
import { api, type User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { designOf, MOTIF_NAMES, PALETTE_NAMES, PALETTES, randomDesign, writeDesign, type Design } from "@choosy/shared/pixel-avatar";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { launchImageLibraryAsync } from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRoom } from "@/design/room";
import { Button, LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { FormSheet } from "@/design/form-sheet";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { goBack } from "@/pages/go-home";

export default function Picture() {
  const { data: me } = useMe();
  return me ? <Draw me={me} /> : null;
}

const GAP = 10;
const PATTERNS = 4;
const COLOURS = 6;

/** Another drawing, or a photo. */
function Draw({ me }: { me: User }) {
  const router = useRouter();
  const width = useRoom();
  const [design, setDesign] = useState(() => designOf(me));
  /** What is shown: the picture one has, a drawing being made, or a photo of the phone, already cut to a square. */
  const [chosen, setChosen] = useState<"none" | "drawing" | { photo: string }>("none");
  const save = useProfileMutation(async () => (typeof chosen === "object" ? api.uploadPhoto(await (await fetch(chosen.photo)).blob()) : api.chooseAvatar(writeDesign(design))));
  const draw = (change: Partial<Design>) => {
    feel.touch();
    setDesign((old) => ({ ...old, ...change }));
    setChosen("drawing");
  };
  const choosePhoto = async () => {
    const { assets } = await launchImageLibraryAsync({ mediaTypes: "images", allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (assets?.[0]) setChosen({ photo: assets[0].uri });
  };
  const drawn = { user_id: me.user_id, avatar_url: null, avatar_design: writeDesign(design) };
  const shown = typeof chosen === "object" ? { ...drawn, avatar_url: chosen.photo } : chosen === "drawing" ? drawn : me;
  const isDrawing = chosen === "drawing" || (chosen === "none" && !me.avatar_url);
  const sized = (count: number) => Math.floor((width - 2 * SIDE - (count - 1) * GAP) / count);
  const pattern = Math.min(sized(PATTERNS), 72);
  const colour = Math.min(sized(COLOURS), 48);
  return (
    <FormSheet title={t("My picture")}>
      <View style={styles.now}>
        <Face person={shown} size={148} />
        <View style={styles.does}>
          <LittleButton title={t("Surprise me")} kind="calm" onPress={() => draw(randomDesign())} />
          <LittleButton title={t(typeof chosen === "object" ? "Another photo" : "Choose a photo")} kind="calm" onPress={() => void choosePhoto()} />
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("Pattern")} style={styles.choices}>
        {MOTIF_NAMES.map((motif) => (
          <Choice key={motif} label={t(MOTIFS[motif])} size={pattern} isOn={isDrawing && design.motif === motif} onPress={() => draw({ motif })}>
            <Face person={{ ...drawn, avatar_design: writeDesign({ ...design, motif }) }} size={pattern - 10} />
          </Choice>
        ))}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("Colours")} style={styles.choices}>
        {PALETTE_NAMES.map((palette) => (
          <Choice key={palette} label={t(COLOURINGS[palette])} size={colour} isOn={isDrawing && design.palette === palette} onPress={() => draw({ palette })}>
            <View style={[styles.stripes, { width: colour - 10, height: colour - 10 }]}>
              {PALETTES[palette].map((one) => (
                <View key={one} style={{ flex: 1, backgroundColor: one }} />
              ))}
            </View>
          </Choice>
        ))}
      </View>
      {save.error && <Words style={styles.error}>{save.error.message}</Words>}
      <Button title={t("Save")} isBusy={save.isPending} isOff={chosen === "none"} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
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
  does: { flexDirection: "row", gap: 10 },
  choices: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: GAP },
  choice: { alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: "transparent" },
  on: { borderColor: colors.text },
  stripes: { flexDirection: "row", borderRadius: 99, overflow: "hidden", transform: [{ rotate: "45deg" }] },
  error: { color: colors.danger },
});
