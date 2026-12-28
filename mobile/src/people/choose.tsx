import type { Person } from "@choosy/shared/api";
import { calledLike } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { useMemo, useState, type ReactNode } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Apart } from "@/design/apart";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { useRoom } from "@/design/room";
import { Round } from "@/design/round";
import { Seek } from "@/design/seek";
import { StepHead } from "@/design/step-head";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { useFriendLines } from "@/people/circle";

/** Seen at once, on two rows. More go on to the side, and can be searched. */
const FEW = 8;
const COLUMNS = 4;
const NAMED = 104;
const WITH_STATE = 120;

/** My friends to choose from, the closest first, and those who are chosen. `without`: those who are not to be shown. */
export function useChoice(without: number[] = [], start: Person[] = []) {
  const lines = useFriendLines();
  const [chosen, setChosen] = useState<Person[]>(start);
  const friends = lines?.map(({ person }) => person).filter(({ user_id }) => !without.includes(user_id));
  return {
    friends,
    chosen,
    toggle: (person: Person) => setChosen((all) => (all.some((p) => p.user_id === person.user_id) ? all.filter((p) => p.user_id !== person.user_id) : [...all, person])),
    clear: () => setChosen([]),
  };
}
type Choice = ReturnType<typeof useChoice>;

interface ChooseFriendsProps {
  title: string;
  onBack?: () => void;
  choice: Choice;
  /** Where each stands, under their name. */
  stateOf?: (friend: Person) => string | undefined;
  /** They show, and cannot be chosen. */
  isOff?: (friend: Person) => boolean;
  /** Between the title and the faces. */
  above?: ReactNode;
  /** What to do with those who are chosen. */
  children: ReactNode;
}

/** In a sheet: friends to touch, then what is done with them. */
export function ChooseFriends({ title, onBack, choice: { friends = [], chosen, toggle }, stateOf, isOff, above, children }: ChooseFriendsProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const isMany = friends.length > FEW;
  return (
    <View style={styles.sheet}>
      {typed === null ? (
        <StepHead title={title} onBack={onBack}>
          {isMany && <Round icon="search" label={t("Search my friends")} onPress={() => setTyped("")} />}
        </StepHead>
      ) : (
        <View style={styles.search}>
          <Seek value={typed} onChange={setTyped} hint={t("Name of a friend")} label={t("Search my friends")} opensKeyboard style={styles.field} />
          <Round icon="cross" label={t("Close the search")} onPress={() => setTyped(null)} />
        </View>
      )}
      {above}
      <FriendFaces friends={typed ? calledLike(friends, typed) : friends} isMany={isMany} chosen={chosen} onTouch={toggle} stateOf={stateOf} isOff={isOff} />
      <View style={styles.foot}>{children}</View>
    </View>
  );
}

interface FriendFacesProps extends Pick<ChooseFriendsProps, "stateOf" | "isOff"> {
  friends: Person[];
  /** They keep two rows, whatever a search leaves: the sheet does not move under the finger. */
  isMany: boolean;
  chosen: Person[];
  onTouch: (friend: Person) => void;
}

export function FriendFaces({ friends, isMany, chosen, onTouch, stateOf, isOff }: FriendFacesProps) {
  const width = (useRoom() - 2 * MARGIN) / COLUMNS;
  const height = stateOf ? WITH_STATE : NAMED;
  // The last column is cut: it says that there are more.
  const narrow = width * 0.92;
  const pairs = useMemo(() => Array.from({ length: Math.ceil(friends.length / 2) }, (_, i) => friends.slice(2 * i, 2 * i + 2)), [friends]);
  const show = (friend: Person, width: number) => (
    <OneFace key={friend.user_id} friend={friend} width={width} height={height} isChosen={chosen.some((p) => p.user_id === friend.user_id)} state={stateOf?.(friend)} isOff={isOff?.(friend) ?? false} onTouch={onTouch} />
  );
  if (isMany && friends.length === 0) {
    return (
      <View style={[styles.none, { height: 2 * height }]}>
        <Words quiet>{t("Nobody by that name")}</Words>
      </View>
    );
  }
  if (friends.length <= FEW) return <View style={[styles.wall, isMany && { height: 2 * height }]}>{friends.map((friend) => show(friend, width))}</View>;
  return (
    <Apart>
      <FlatList
        horizontal
        data={pairs}
        keyExtractor={([friend]) => String(friend!.user_id)}
        renderItem={({ item }) => <View>{item.map((friend) => show(friend, narrow))}</View>}
        extraData={chosen}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ height: 2 * height, flexGrow: 0 }}
        contentContainerStyle={styles.shelf}
      />
    </Apart>
  );
}

interface OneFaceProps {
  friend: Person;
  width: number;
  height: number;
  isChosen: boolean;
  isOff: boolean;
  state?: string;
  onTouch: (friend: Person) => void;
}

function OneFace({ friend, width, height, isChosen, isOff, state, onTouch }: OneFaceProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[friend.username, state].filter(Boolean).join(", ")}
      accessibilityState={{ checked: isChosen, disabled: isOff }}
      disabled={isOff}
      onPress={() => {
        feel.touch();
        onTouch(friend);
      }}
      style={({ pressed }) => [styles.one, { width, height }, (pressed || isOff) && styles.pale]}
    >
      <View style={[styles.ring, isChosen && styles.chosen]}>
        <Face person={friend} size={60} />
        {isChosen && (
          <View style={styles.check}>
            <Icon name="check" size={14} width={3} />
          </View>
        )}
      </View>
      <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
        {friend.username}
      </Words>
      {state && (
        <Words maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} quiet style={styles.state}>
          {state}
        </Words>
      )}
    </Pressable>
  );
}

const MARGIN = 10;
const styles = StyleSheet.create({
  sheet: { paddingTop: 30, paddingBottom: 6, gap: 14 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: SIDE },
  field: { flex: 1, height: 44, borderRadius: 22 },
  foot: { paddingHorizontal: SIDE },
  wall: { flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", paddingHorizontal: MARGIN },
  shelf: { paddingHorizontal: MARGIN },
  none: { alignItems: "center", justifyContent: "center" },
  one: { alignItems: "center" },
  pale: { opacity: 0.5 },
  ring: { padding: 3, borderRadius: 36, borderWidth: 2.5, borderColor: "transparent" },
  chosen: { borderColor: colors.purple },
  check: { position: "absolute", right: -3, bottom: -3, width: 25, height: 25, borderRadius: 13, borderWidth: 2.5, borderColor: colors.sheet, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  name: { maxWidth: "94%", fontSize: 13.5, lineHeight: 18 },
  state: { maxWidth: "96%", fontSize: 12, lineHeight: 15 },
});
