import type { FriendOnMap, TasteMap, User } from "@choosy/shared/api";
import { exact, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { rarityVerdict } from "@choosy/shared/rarity";
import { alongLine, spread } from "@choosy/shared/taste-map";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const MINE = 34;
const THEIRS = 24;

/** My taste in words, then on a line from mainstream to niche, among those of my friends. `onFriend`: shows one on the map. */
export function Rarity({ map: { me, friends, nb_people }, user, width, onFriend }: { map: TasteMap; user: User; width: number; onFriend: (friend: FriendOnMap) => void }) {
  const long = width - 2 * SIDE - MINE;
  const placed = useMemo(() => {
    if (!me) return [];
    const all = [...friends.map((friend) => ({ friend, at: alongLine(friend.rarity), room: Math.min(0.045, 0.8 / (friends.length + 3)) })), { friend: null, at: alongLine(me.rarity), room: 0.12 }].sort((a, b) => a.at - b.at);
    return spread(all).map((at, i) => ({ friend: all[i]!.friend, at }));
  }, [me, friends]);
  if (!me) return null;
  return (
    <View style={styles.all} pointerEvents="box-none">
      <Words kind="title" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.says}>
        {rarityVerdict(me.rarity)}
      </Words>
      <Words quiet>
        {me.is_sure ? tn(nb_people, "Among {n} person", "Among {n} people", {}, exact) : tn(nb_people, "An early guess, among {n} person", "An early guess, among {n} people", {}, exact)}
      </Words>
      <View style={styles.line}>
        {placed.map(({ friend, at }) =>
          friend ? (
            <Pressable
              key={friend.user_id}
              accessibilityRole="button"
              accessibilityLabel={friend.username}
              accessibilityHint={t("Shows them on the map")}
              hitSlop={{ top: 10, bottom: 10 }}
              onPress={() => onFriend(friend)}
              style={[styles.face, { left: (MINE - THEIRS) / 2 + at * long }]}
            >
              <Face person={friend} size={THEIRS} />
            </Pressable>
          ) : (
            <View key="me" accessible accessibilityLabel={t("You")} style={[styles.face, styles.me, { left: at * long }]}>
              <Face person={user} size={MINE} />
            </View>
          ),
        )}
      </View>
      <View style={styles.ends} accessible={false}>
        <Words kind="small" quiet>
          {t("Mainstream")}
        </Words>
        <Words kind="small" quiet>
          {t("Niche")}
        </Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { paddingHorizontal: SIDE },
  says: { paddingBottom: 6 },
  line: { height: 6, marginTop: 30, marginBottom: 20, borderRadius: 3, backgroundColor: "rgba(255, 255, 255, 0.22)" },
  face: { position: "absolute", top: 3 - THEIRS / 2, borderRadius: THEIRS, boxShadow: `0 0 0 2px ${colors.page}` },
  me: { top: 3 - MINE / 2, borderRadius: MINE, zIndex: 1, boxShadow: "0 0 0 3px white" },
  ends: { flexDirection: "row", justifyContent: "space-between" },
});
