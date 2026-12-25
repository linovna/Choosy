import { RECORD_NAMES } from "@choosy/shared/ranking";
import { SKINS, type SkinName } from "@choosy/shared/trophies/skins";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Over } from "@/pages/over";
import { Record } from "@/records/record";
import { RecordInHand } from "@/records/record-in-hand";

const NAMES = Object.keys(SKINS) as SkinName[];

export default function Records() {
  const [skin, setSkin] = useState<SkinName>("classic");
  const [tier, setTier] = useState(0);
  const [timed, setTimed] = useState("");
  const record = RECORD_NAMES[tier]!;
  const tell = (all: number[]) => {
    const sorted = [...all].sort((a, b) => a - b);
    setTimed(`${all.length} pictures, ${sorted[Math.floor(all.length / 2)]?.toFixed(1)} ms each, ${sorted[Math.floor(all.length * 0.95)]?.toFixed(1)} ms the slowest`);
  };
  return (
    <Over title="Records" buttons={[{ icon: "shuffle", label: "Another metal", onPress: () => setTier((tier + 1) % 3) }]}>
      <View style={styles.hand}>
        <RecordInHand record={record} skin={skin} ranking={3} size={250} onTimed={tell} />
      </View>
      <Words kind="small" quiet style={styles.words}>
        {SKINS[skin].title}. {timed}
      </Words>
      <View style={styles.all}>
        {NAMES.map((name) => (
          <Pressable key={name} accessibilityLabel={SKINS[name].title} onPress={() => setSkin(name)} style={[styles.one, name === skin && styles.held]}>
            <Record record={record} skin={name} ranking={3} size={56} />
          </Pressable>
        ))}
      </View>
    </Over>
  );
}

const styles = StyleSheet.create({
  hand: { alignItems: "center", paddingVertical: 30 },
  words: { textAlign: "center", paddingHorizontal: SIDE, minHeight: 40 },
  all: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, padding: 12 },
  one: { padding: 4, borderRadius: 12 },
  held: { backgroundColor: colors.raised },
});
