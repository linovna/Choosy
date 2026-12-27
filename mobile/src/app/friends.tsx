import { normalize } from "@choosy/shared/format";
import { FRIEND_ORDERS, type FriendOrderName } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { friendsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useDeferredValue, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Menu } from "@/design/menu";
import { Missing } from "@/design/missing";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Over, OVER_HEAD } from "@/pages/over";
import { ORDER_NAMES, useFriendLines } from "@/people/circle";
import { FriendRow } from "@/people/friend-row";

/** All my friends, in an order that says why each is where they are. An order, never a filter: nobody disappears. */
export default function Friends() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const [order, setOrder] = useState<FriendOrderName>("closest");
  const [typed, setTyped] = useState<string | null>(null);
  const sought = useDeferredValue(normalize(typed ?? ""));
  const friends = useFriendLines(order);
  const known = useQuery(friendsQuery);
  const found = friends?.filter(({ person }) => normalize(person.username).includes(sought));
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  return (
    <Over
      title={t("My friends")}
      scrolled={scrolled}
      buttons={[
        { icon: "search", label: t("Search my friends"), onPress: () => setTyped("") },
        { icon: "add", label: t("Add a friend"), onPress: () => router.push("/find") },
      ]}
    >
      <Animated.FlatList
        data={found}
        keyExtractor={({ person }) => String(person.user_id)}
        onScroll={onScroll}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}
        ListHeaderComponent={
          typed === null ? (
            <>
              <Words kind="title" style={styles.title}>
                {t("My friends")}
              </Words>
              <View style={styles.order}>
                <Menu
                  label={t("Order: {label}", { label: t(FRIEND_ORDERS[order].label) })}
                  choices={ORDER_NAMES.map((name) => ({ title: t(FRIEND_ORDERS[name].label), symbol: name === order ? "checkmark" : undefined, onPress: () => setOrder(name) }))}
                >
                  <View style={styles.by}>
                    <Icon name="order" size={20} color={order === "closest" ? colors.quiet : colors.text} />
                    <Words quiet={order === "closest"} style={styles.byWords}>
                      {t(FRIEND_ORDERS[order].label)}
                    </Words>
                  </View>
                </Menu>
              </View>
            </>
          ) : (
            <View style={styles.search}>
              <Seek value={typed} onChange={setTyped} hint={t("Name of a friend")} label={t("Search my friends")} opensKeyboard style={styles.field} />
              <GlassButtons buttons={[{ icon: "cross", label: t("Close the search"), onPress: () => setTyped(null) }]} />
            </View>
          )
        }
        ListEmptyComponent={
          friends === undefined ? (
            <Missing of={[known]} />
          ) : (
            <View style={styles.none}>
              <Words kind="heading" style={styles.center}>
                {t("None of your friends is called “{name}”", { name: typed?.trim() ?? "" })}
              </Words>
              <Button title={t("Search on Choosy")} kind="calm" onPress={() => router.push({ pathname: "/find", params: { name: typed?.trim() } })} />
            </View>
          )
        }
        renderItem={({ item }) => <FriendRow friend={item} isTight />}
      />
    </Over>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: SIDE, paddingTop: 8 },
  order: { alignItems: "flex-start", paddingHorizontal: SIDE },
  by: { flexDirection: "row", alignItems: "center", gap: 9, height: 46 },
  byWords: { fontSize: 15.5, fontWeight: "600" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: SIDE, paddingRight: 12, paddingVertical: 8 },
  field: { flex: 1 },
  none: { gap: 22, paddingTop: 40, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
});
