import type { Playlist, User } from "@choosy/shared/api";
import { exact, formatSince, plural } from "@choosy/shared/format";
import { profilePath } from "@choosy/shared/profile-path";
import { playlistsQuery, profileQuery, skinsQuery, useMe } from "@choosy/shared/queries";
import { favouritesStory } from "@choosy/shared/story";
import { isKnown } from "@choosy/shared/trophies/skins";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Face } from "@/design/face";
import type { GlassButton } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { Part, Pill } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { MyFavourites } from "@/me/favourites";
import { FirstRecord } from "@/me/first-record";
import { Page } from "@/pages/page";
import { recordsAmong, Wall } from "@/records/hung";
import { Fan } from "@/records/skins";
import { useShowStory } from "@/story/show";

/** My records on this page, the rarest first. */
const ON_PAGE = 6;

/** What I would show of myself: it starts as the page of someone else does. */
export function Me() {
  const router = useRouter();
  const client = useQueryClient();
  const asked = useMe();
  const mine = useQuery(playlistsQuery);
  const me = asked.data;
  const playlists = mine.data;
  const { data: found } = useQuery({ ...profileQuery(me?.code ?? ""), enabled: me?.is_guest === false });
  const profile = found?.hidden === false ? found : undefined;
  const records = useMemo(() => recordsAmong((playlists ?? []).filter((p) => p.role !== "viewer")), [playlists]);
  const [isRefreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await client.refetchQueries({ type: "active" }).catch(() => undefined);
    setRefreshing(false);
  };
  // Whoever has no account has no page, only rankings.
  const duels = me?.is_guest ? playlists?.reduce((sum, p) => sum + p.nb_comparisons, 0) : profile?.nb_comparisons;
  const since = profile && ` since ${formatSince(profile.member_since)}`;
  const show = useShowStory();
  const favourites = profile?.favourites ?? [];
  const ways = me && favourites.length > 0 && [
    { title: "Send my page", symbol: "paperplane", onPress: () => sharePage(me) } as const,
    { title: "Make a story of my favourites", symbol: "photo", onPress: () => show([favouritesStory({ tracks: favourites })], SITE + profilePath(me)) } as const,
  ];
  const buttons: GlassButton[] = [
    ...(__DEV__ ? [{ icon: "covers", label: "Workshop", onPress: () => router.push("/workshop") } as const] : []),
    ...(me && !me.is_guest ? [{ icon: "send", label: "Share my page", ...(ways ? { choices: ways } : { onPress: () => sharePage(me) }) } as const] : []),
    { icon: "gear", label: "Settings", onPress: () => router.push("/settings") },
  ];
  return (
    <Page title="" buttons={buttons} onRefresh={refresh} isRefreshing={isRefreshing}>
      {me && (
        <View style={styles.who}>
          <Picture me={me} />
          <View style={styles.name}>
            <Words kind="title" style={styles.large}>
              {me.is_guest ? "You" : me.username}
            </Words>
            {duels !== undefined && <Words quiet>{duels === 0 ? "No duel yet" : `${plural(duels, "duel", "duels", exact)}${since ?? " so far"}`}</Words>}
          </View>
        </View>
      )}
      {(!me || !playlists) && <Missing of={[asked, mine]} />}
      {/* Only once there is something to keep. */}
      {me?.is_guest && duels !== undefined && duels > 0 && (
        <View style={styles.keep}>
          <Button title="Create an account to keep it all" onPress={() => router.push("/account")} />
        </View>
      )}
      {playlists && records.length === 0 && <FirstRecord playlists={playlists} />}
      {records.length > 0 && (
        <>
          {profile && <MyFavourites songs={profile.favourites} />}
          <Records all={records} skin={me?.record_skin} />
          <Skins />
        </>
      )}
    </Page>
  );
}

const sharePage = (me: User) => void Share.share({ url: `${SITE}${profilePath(me)}` }).catch(() => undefined);

/** A touch changes it, which the pencil says. */
function Picture({ me }: { me: User }) {
  const router = useRouter();
  if (me.is_guest) return <Face person={me} size={84} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Change my picture" onPress={() => router.push("/settings/picture")} style={({ pressed }) => pressed && styles.pressed}>
      <Face person={me} size={84} />
      <View style={styles.pencil}>
        <Icon name="pencil" size={16} />
      </View>
    </Pressable>
  );
}

function Records({ all, skin }: { all: Playlist[]; skin: string | null | undefined }) {
  const router = useRouter();
  const more = all.length > ON_PAGE ? { title: `See all ${all.length}`, onPress: () => router.push("/records") } : undefined;
  return (
    <Part title="My records" more={more}>
      <Wall all={all.slice(0, ON_PAGE)} skin={skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Part>
  );
}

/** What they are for, and the way to all of them. */
function Skins() {
  const router = useRouter();
  const { data: skins } = useQuery(skinsQuery);
  if (!skins) return null;
  const isNew = skins.some((skin) => skin.is_new);
  const mine = skins.filter((skin) => skin.is_earned && skin.name !== "classic" && isKnown(skin.name)).sort((a, b) => Number(b.is_new) - Number(a.is_new));
  // With nothing found yet, what there is to find.
  const shown = mine.length >= 3 ? mine : [...mine, ...skins.filter((skin) => !skin.is_earned && isKnown(skin.name))];
  return (
    <Part title="My skins">
      <Pressable accessibilityRole="button" onPress={() => router.push("/skins")} style={({ pressed }) => [styles.skins, pressed && styles.shrunk]}>
        <Fan names={shown.map(({ name }) => name)} />
        <View style={styles.beside}>
          <Words>{isNew ? "You found new ones" : "Give your records another look"}</Words>
          <Pill title="See my skins" />
        </View>
      </Pressable>
    </Part>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 4, paddingHorizontal: SIDE },
  name: { flex: 1, minWidth: 0, gap: 4 },
  large: { fontSize: 36, lineHeight: 40, letterSpacing: -0.9 },
  pencil: { position: "absolute", right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, boxShadow: `0 0 0 3px ${colors.page}` },
  pressed: { opacity: 0.6 },
  keep: { paddingTop: 22, paddingHorizontal: SIDE },
  skins: { flexDirection: "row", alignItems: "center", gap: 22, marginHorizontal: 16, paddingVertical: 20, paddingHorizontal: 22, borderRadius: 26, backgroundColor: colors.card },
  shrunk: { transform: [{ scale: 0.98 }] },
  beside: { flex: 1, gap: 14 },
});
