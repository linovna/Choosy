import type { Skin } from "@choosy/shared/api";
import { areEyes } from "@choosy/shared/eyes/names";
import { phrase, t } from "@choosy/shared/i18n";
import { skinsQuery } from "@choosy/shared/queries";
import { ONE_OF_EACH, someOf, type SkinName } from "@choosy/shared/trophies/skins";
import { EACH_ITS_OWN, useNewSkins, useWardrobe, useWorn, type SkinKind } from "@choosy/shared/wardrobe";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, View, type FlatList } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useInRoom, useRoom } from "@/design/room";
import { Halves } from "@/design/halves";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Eyes } from "@/mascot/eyes";
import { Over, OVER_HEAD } from "@/pages/over";
import { recordAddress } from "@/records/picture";
import { RecordInHand } from "@/records/record-in-hand";
import { SkinPicture, titleOf } from "@/records/skins";

const KINDS = { records: phrase("Records"), eyes: phrase("Eyes") };
const GAP = 10;

/** What I wear, large, then all I have, to try on with a touch, then what is left to find. Never how many: nothing here is late. */
export default function MySkins() {
  const { kind: asked } = useLocalSearchParams<{ kind?: SkinKind }>();
  const [kind, setKind] = useState<SkinKind>(asked === "eyes" ? "eyes" : "records");
  return <Wardrobe key={kind} kind={kind} onKind={setKind} />;
}

function Wardrobe({ kind, onKind }: { kind: SkinKind; onKind: (kind: SkinKind) => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const width = useRoom();
  const inRoom = useInRoom();
  const { mine, canMix, toFind, fresh } = useWardrobe(kind);
  const asked = useQuery(skinsQuery);
  const { names } = useNewSkins({ isOnlyTold: true });
  // Those of this half are in sight.
  const other = kind === "eyes" ? "records" : "eyes";
  const isNewThere = names.some((name) => areEyes(name) === (other === "eyes"));
  const { worn, wear } = useWorn(kind);
  const list = useRef<FlatList<Skin>>(null);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  const across = kind === "eyes" ? 2 : 4;
  const size = Math.floor((width - 2 * SIDE - (across - 1) * GAP) / across);
  const found = mine?.map(({ name }) => name) ?? [];
  const isMixed = worn === ONE_OF_EACH;
  const how = mine?.find(({ name }) => name === worn)?.how;
  return (
    <Over title={t("My skins")} scrolled={scrolled}>
      <Animated.FlatList
        ref={list}
        data={toFind ?? []}
        keyExtractor={({ name }) => name}
        onScroll={onScroll}
        showsVerticalScrollIndicator={false}
        initialNumToRender={4}
        contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}
        ListHeaderComponent={
          <>
            <Words kind="title" style={styles.title}>
              {t("My skins")}
            </Words>
            <Halves among={{ records: t(KINDS.records), eyes: t(KINDS.eyes) }} value={kind} fresh={isNewThere ? [other] : []} onChange={onKind} />
            <View style={styles.worn}>
              {kind === "eyes" ? <Eyes height={132} skin={worn} life="lively" /> : <Three skins={isMixed ? someOf(found, 3) : [worn, worn, worn] as SkinName[]} />}
              <View accessibilityLiveRegion="polite" style={styles.named}>
                <Words kind="heading" style={styles.large}>
                  {titleOf(worn)}
                </Words>
                <View style={styles.how}>
                  {how && <Icon name="check" size={17} color={colors.lilac} width={3} />}
                  <Words quiet style={styles.center}>
                    {isMixed ? t(EACH_ITS_OWN) : (how ?? t("Yours from the start"))}
                  </Words>
                </View>
              </View>
            </View>
            {!mine && <Missing of={[asked]} />}
            <View accessibilityRole="radiogroup" accessibilityLabel={kind === "eyes" ? t("Skin of the eyes") : t("Skin of my records")} style={styles.mine}>
              {(canMix ? [ONE_OF_EACH, ...found] : found).map((name) => (
                <Pressable
                  key={name}
                  accessibilityRole="radio"
                  accessibilityLabel={fresh?.includes(name) ? t("{skin}, new", { skin: titleOf(name)! }) : titleOf(name)}
                  accessibilityState={{ checked: name === worn }}
                  onPress={() => {
                    feel.choice();
                    wear(name);
                    list.current?.scrollToOffset({ offset: 0, animated: true });
                  }}
                  style={({ pressed }) => [styles.one, { width: size, height: kind === "eyes" ? size / 1.7 : size }, name === worn && styles.on, pressed && styles.pressed]}
                >
                  {kind === "eyes" ? <Eyes height={size * 0.36} skin={name} life="still" isOnlySeen /> : name === ONE_OF_EACH ? <Mixed found={found} size={size} /> : <SkinPicture name={name} size={size * 0.76} />}
                  {fresh?.includes(name) && (
                    <View style={styles.new}>
                      <Words style={styles.newWords}>{t("New")}</Words>
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
            {toFind && toFind.length > 0 && (
              <Words kind="heading" accessibilityRole="header" style={styles.toFind}>
                {t("To find")}
              </Words>
            )}
          </>
        }
        renderItem={({ item }) => <ToFind skin={item} kind={kind} />}
      />
    </Over>
  );
}

/** Four of the skins found, together in the room of one. */
function Mixed({ found, size }: { found: string[]; size: number }) {
  return (
    <View style={[styles.mixed, { width: size * 0.8 }]}>
      {someOf(found, 4).map((name, i) => (
        <SkinPicture key={i} name={name} size={size * 0.37} />
      ))}
    </View>
  );
}

/** The three metals side by side, the diamond in front. A touch plays them. `skins`: from left to right. */
function Three({ skins: [left, middle, right] }: { skins: SkinName[] }) {
  return (
    <View style={styles.three}>
      <RecordInHand record="gold" skin={left!} size={100} isOnShow />
      <View style={styles.front}>
        <RecordInHand record="diamond" skin={middle!} size={138} isOnShow />
      </View>
      <RecordInHand record="platinum" skin={right!} size={100} isOnShow />
    </View>
  );
}

/** Its outline only: the colours are the surprise. Eyes sleep until they are found. */
function ToFind({ skin: { name, how }, kind }: { skin: Skin; kind: SkinKind }) {
  return (
    <View accessible style={styles.row}>
      {kind === "eyes" ? (
        <Svg width={68} height={36} viewBox="-90 -48 180 96" fill="none" stroke="rgba(255, 255, 255, 0.3)" strokeWidth={5} strokeLinecap="round">
          <Path d="M-78 4Q-42 22 -6 4M6 4Q42 22 78 4" />
        </Svg>
      ) : (
        <Image source={recordAddress({ record: "gold", skin: name as SkinName }, 62)} tintColor="#ffffff" style={styles.outline} accessible={false} />
      )}
      <Words style={styles.words}>{how}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 14 },
  worn: { alignItems: "center", gap: 18, paddingTop: 30, paddingBottom: 26 },
  three: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  front: { zIndex: 1, marginHorizontal: -10 },
  named: { alignItems: "center", gap: 6, paddingHorizontal: SIDE },
  large: { fontSize: 28, lineHeight: 32 },
  how: { flexDirection: "row", alignItems: "center", gap: 6 },
  center: { textAlign: "center", flexShrink: 1 },
  mine: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: SIDE },
  one: { alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.card },
  on: { boxShadow: `0 0 0 3px ${colors.purple}` },
  mixed: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4 },
  pressed: { transform: [{ scale: 0.93 }] },
  new: { position: "absolute", top: -8, alignSelf: "center", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 99, backgroundColor: colors.purple },
  newWords: { fontSize: 12, lineHeight: 16, fontWeight: "700" },
  toFind: { paddingTop: 34, paddingBottom: 6, paddingHorizontal: SIDE },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 78, paddingHorizontal: SIDE },
  outline: { width: 62, height: 62, marginHorizontal: 3, opacity: 0.2 },
  words: { flex: 1 },
});
