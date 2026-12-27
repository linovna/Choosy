import { api, type Person, type Profile, type Track } from "@choosy/shared/api";
import { percent, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { NETWORKS } from "@choosy/shared/networks";
import { friendsQuery, profileQuery, relationIn, useFriendsMutation, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { metalOf } from "@choosy/shared/record-names";
import { dressOf } from "@choosy/shared/trophies/skins";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom, useRoom } from "@/design/room";
import { ask } from "@/design/ask";
import { Bars } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import type { GlassButton } from "@/design/glass";
import type { Choice } from "@/design/menu";
import { LargeName } from "@/design/large-name";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { Part, Pill, Shelf } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { seenAs } from "@/device/ahead";
import { feel } from "@/device/feel";
import { player, useSound, usePreviewStatus } from "@/device/player";
import { GroupRow } from "@/groups/group-row";
import { Over, OVER_HEAD } from "@/pages/over";
import { LargeAskButton } from "@/people/ask";
import { useBlock } from "@/people/block";
import { Exchange } from "@/people/exchange";
import { useTheirMusic, type Theirs } from "@/people/their-music";
import { Together } from "@/people/together";
import { recordsAmong, Wall } from "@/records/hung";
import { Record } from "@/records/record";
import { Fan, useTheirSkins } from "@/records/skins";

/** In a sentence about what is theirs: "Ana’s", in French "d’Ana". */
const whose = (name: string) => t(name.endsWith("s") ? "{name}’" : "{name}’s", { name });
/** Their records on this page: the page is about the two of us, and their music comes after. */
const ON_PAGE = 3;
const GAP = 8;
const BADGE = 30;

/** Someone: do we hear the same thing, what they love, what they won, and all their music. */
export default function PersonPage() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const width = useRoom();
  const inRoom = useInRoom();
  const { data: me } = useMe();
  const asked = useQuery(profileQuery(code));
  const found = asked.data;
  const profile = found?.hidden === false ? found : undefined;
  const isMe = found?.user.user_id === me?.user_id;
  // The name and the face that were just touched: the rest comes under them.
  const user = found?.user ?? seenAs(code);
  const { data: friends } = useQuery(friendsQuery);
  // A friend shows me everything: no need to wait for their profile to ask for their music.
  const isFriend = user !== undefined && friends !== undefined && relationIn(friends, user.user_id) === "friends";
  const theirs = useTheirMusic(code, profile !== undefined || isFriend);
  const music = profile && theirs;
  const buttons = useButtons(found?.user, profile);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  useSound();
  if (!user) return <Over><Missing of={[asked]} /></Over>;

  const relation = found?.relation;
  const isStranger = found !== undefined && !isMe && relation !== "friends";
  const shared = profile?.mutual_friends.length ?? 0;
  const about = found?.hidden ? t("Private profile") : relation === "received" ? t("Wants to be your friend") : isStranger && shared > 0 ? t("{friends} in common", { friends: plural(shared, "friend") }) : undefined;
  const size = Math.floor((width - 2 * SIDE - 2 * GAP) / 3);
  return (
    <Over title={user.username} scrolled={scrolled} titleLeaves={84} buttons={isMe ? [] : buttons}>
      <Animated.FlatList
        data={music ?? []}
        keyExtractor={({ playlist_id }) => String(playlist_id)}
        numColumns={3}
        columnWrapperStyle={styles.line}
        onScroll={onScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}
        ListHeaderComponent={
          <>
            <View style={styles.who}>
              <Face person={user} size={84} />
              <View style={styles.name}>
                <LargeName name={user.username} />
                {about && <Words quiet>{about}</Words>}
              </View>
            </View>
            {!found && <Missing of={[asked]} />}
            {isStranger && !me?.is_guest && (
              <View style={styles.ask}>
                <LargeAskButton person={user} />
              </View>
            )}
            {profile?.compatibility && !isMe && <Together person={user} compatibility={profile.compatibility} />}
            {profile && music && !isMe && <Exchange person={user} music={music} score={profile.compatibility?.score ?? null} isFriend={relation === "friends"} />}
            {profile && <Favourites title={t("{whose} favourites", { whose: whose(user.username) })} songs={profile.favourites} />}
            {profile && music && <Records person={user} music={music} />}
            {profile && !isMe && <Skins person={user} skins={profile.skins} />}
            {profile && profile.groups.length > 0 && (
              <Part title={t("{whose} groups", { whose: whose(user.username) })}>
                {profile.groups.map((group) => (
                  <GroupRow key={group.code} group={group} />
                ))}
              </Part>
            )}
            {music?.length === 0 && <Words quiet style={styles.nothing}>{t("{name} has not ranked anything yet", { name: user.username })}</Words>}
            {music && music.length > 0 && <Part title={t("{whose} music", { whose: whose(user.username) })}>{null}</Part>}
          </>
        }
        renderItem={({ item }) => <Ranked item={item} size={size} skin={user.record_skin} name={user.username} />}
      />
    </Over>
  );
}

/** Writing to them, on the networks they gave, and what is rarely done to someone. */
function useButtons(person: Person | undefined, profile: Profile | undefined): GlassButton[] {
  const router = useRouter();
  const { data: friends } = useQuery(friendsQuery);
  const remove = useFriendsMutation(api.removeFriend);
  const block = useBlock();
  if (!person) return [];
  const { username, user_id, code } = person;
  const isFriend = friends !== undefined && relationIn(friends, user_id) === "friends";
  const talk = NETWORKS.flatMap(({ key, label, url }): Choice[] => {
    const handle = profile?.socials[key];
    return handle ? [{ title: label, detail: handle, onPress: () => void Linking.openURL(url(handle)) }] : [];
  });
  const more: Choice[] = [
    ...(isFriend
      ? [
          {
            title: t("Remove from my friends"),
            symbol: "person.badge.minus",
            onPress: () =>
              ask({ title: t("Remove {name}?", { name: username }), detail: t("The rankings you already share stay shared."), yes: t("Remove") }, () =>
                remove.mutate(user_id, { onSuccess: () => say(t("{name} is no longer your friend", { name: username })), onError: ({ message }) => say(message) }),
              ),
          } satisfies Choice,
        ]
      : []),
    { title: t("Block"), symbol: "hand.raised", isDangerous: true, isApart: isFriend, onPress: () => block.ask(person, isFriend) },
    { title: t("Report"), symbol: "flag", isDangerous: true, onPress: () => router.push({ pathname: "/person/[code]/report", params: { code } }) },
  ];
  return [...(talk.length > 0 ? [{ icon: "talk", label: t("Write to {name}", { name: username }), choices: talk } as const] : []), { icon: "more", label: t("More"), choices: more }];
}

const FAVOURITE = 200;

function Favourites({ title, songs }: { title: string; songs: Track[] }) {
  if (songs.length === 0) return null;
  return (
    <Part title={title}>
      <Shelf>
        {songs.map((track) => (
          <Favourite key={track.track_id} track={track} />
        ))}
      </Shelf>
    </Part>
  );
}

/** A touch plays it. */
function Favourite({ track }: { track: Track }) {
  const status = usePreviewStatus(track.track_id);
  const isHeard = status === "playing" || status === "loading";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${track.title}, ${track.artist}`}
      accessibilityHint={isHeard ? t("Stops it") : t("Plays it")}
      onPress={() => {
        feel.touch();
        player.toggle(track.track_id, track.preview_url);
      }}
      style={({ pressed }) => [styles.favourite, pressed && styles.pressed]}
    >
      <Cover url={track.cover_url} size={FAVOURITE} corner={6} />
      {isHeard && (
        <View style={styles.heard}>
          <Bars />
        </View>
      )}
      <Words kind="strong" numberOfLines={1} style={styles.song}>
        {track.title}
      </Words>
      <Words kind="small" quiet numberOfLines={1}>
        {track.artist}
      </Words>
    </Pressable>
  );
}

function Records({ person, music }: { person: Person; music: Theirs[] }) {
  const router = useRouter();
  const all = useMemo(() => recordsAmong(music), [music]);
  if (all.length === 0) return null;
  const more = all.length > ON_PAGE ? { title: t("See all {n}", { n: all.length }), onPress: () => router.push({ pathname: "/person/[code]/records", params: { code: person.code } }) } : undefined;
  return (
    <Part title={t("{whose} records", { whose: whose(person.username) })} more={more}>
      <Wall all={all.slice(0, ON_PAGE)} skin={person.record_skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Part>
  );
}

function Skins({ person, skins }: { person: Person; skins: string[] }) {
  const router = useRouter();
  const theirs = useTheirSkins(skins);
  if (!theirs || theirs.missing.length + theirs.both.length === 0) return null;
  const { missing, both } = theirs;
  return (
    <Part title={t("{whose} skins", { whose: whose(person.username) })}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/person/[code]/skins", params: { code: person.code } })}
        style={({ pressed }) => [styles.skins, pressed && styles.shrunk]}
      >
        <Fan names={[...missing, ...both].map(({ name }) => name)} />
        <View style={styles.beside}>
          <Words>{missing.length > 0 ? t("{n} you don’t have yet", { n: missing.length }) : t("You have them all too")}</Words>
          <Pill title={missing.length > 0 ? t("How to get them") : t("See all")} />
        </View>
      </Pressable>
    </Part>
  );
}

/** One of their rankings, which opens next to mine. */
function Ranked({ item, size, skin, name }: { item: Theirs; size: number; skin: string | null; name: string }) {
  const router = useRouter();
  const { record } = recordOf(item);
  const under = item.alike === undefined ? (item.kind === "playlist" ? t("Playlist") : (item.artist ?? "")) : t("{share} alike", { share: percent(item.alike) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, t("ranked by {name}", { name }), record && metalOf(record), under].filter(Boolean).join(", ")}
      onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: item.playlist_id } })}
      style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}
    >
      <View>
        <Cover url={item.picture_big ?? item.picture_med} size={size} corner={6} />
        {record && (
          <View style={[styles.badge, { borderRadius: BADGE }]}>
            <Record record={record} skin={dressOf(item, skin)} ranking={item.playlist_id} size={BADGE} />
          </View>
        )}
      </View>
      <Words numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.title}>
        {item.title}
      </Words>
      <Words quiet={item.alike === undefined} numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.under, item.alike !== undefined && styles.alike]}>
        {under}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  message: { padding: SIDE, textAlign: "center" },
  nothing: { paddingTop: 34, paddingHorizontal: SIDE },
  who: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 10, paddingHorizontal: SIDE },
  name: { flex: 1, minWidth: 0, gap: 4 },
  ask: { paddingTop: 22, paddingHorizontal: 16 },
  beside: { flex: 1, gap: 14 },
  favourite: { width: FAVOURITE },
  heard: { position: "absolute", top: FAVOURITE - 40, right: 10, padding: 8, borderRadius: 12, backgroundColor: "rgba(15, 13, 19, 0.7)" },
  song: { fontSize: 18, paddingTop: 9 },
  skins: { flexDirection: "row", alignItems: "center", gap: 22, marginHorizontal: 16, paddingVertical: 20, paddingHorizontal: 22, borderRadius: 26, backgroundColor: colors.card },
  shrunk: { transform: [{ scale: 0.98 }] },
  pressed: { opacity: 0.6 },
  line: { gap: GAP, paddingHorizontal: SIDE, paddingBottom: 14 },
  badge: { position: "absolute", right: 5, bottom: 5, padding: 3, backgroundColor: "rgba(15, 13, 19, 0.85)" },
  title: { paddingTop: 6, fontSize: 13.5, lineHeight: 18, fontWeight: "600" },
  under: { fontSize: 13.5, lineHeight: 17 },
  alike: { color: colors.lilac },
});
