import type { Playlist, User } from "@choosy/shared/api";
import { formatSince, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { playlistsQuery, profileQuery, skinsQuery, useMe } from "@choosy/shared/queries";
import { favouritesStory } from "@choosy/shared/story";
import { isKnown } from "@choosy/shared/trophies/skins";
import { useNewSkins } from "@choosy/shared/wardrobe";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Face } from "@/design/face";
import type { GlassButton } from "@/design/glass";
import { Icon } from "@/design/icon";
import { LargeName } from "@/design/large-name";
import { Missing } from "@/design/missing";
import { Part, Pill } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { MyFavourites } from "@/me/favourites";
import { FirstRecord } from "@/me/first-record";
import { Page } from "@/pages/page";
import { recordsAmong, Wall } from "@/records/hung";
import { useOpenNew } from "@/records/new-skins";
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
  const refresh = () => client.refetchQueries({ type: "active" });
  // Whoever has no account has no page, only rankings.
  const duels = me?.is_guest ? playlists?.reduce((sum, p) => sum + p.nb_comparisons, 0) : profile?.nb_comparisons;
  const played = plural(duels ?? 0, "duel");
  const { names: skins } = useNewSkins({ isOnlyTold: true });
  const show = useShowStory();
  const favourites = profile?.favourites ?? [];
  const ways = me && favourites.length > 0 && [
    { title: t("Send my page"), symbol: "paperplane", onPress: () => sharePage(me) } as const,
    { title: t("Make a story of my favourites"), symbol: "photo", onPress: () => show([favouritesStory({ tracks: favourites })], SITE + profilePath(me)) } as const,
  ];
  const buttons: GlassButton[] = [
    ...(__DEV__ ? [{ icon: "covers", label: "Workshop", onPress: () => router.push("/workshop") } as const] : []), // not shown
    ...(me && !me.is_guest ? [{ icon: "send", label: t("Share my page"), ...(ways ? { choices: ways } : { onPress: () => sharePage(me) }) } as const] : []),
    { icon: "gear", label: t("Settings"), onPress: () => router.push("/settings") },
  ];
  return (
    <Page title="" buttons={buttons} onRefresh={refresh}>
      {me && (
        <View style={styles.who}>
          <Picture me={me} />
          <View style={styles.name}>
            <LargeName name={me.is_guest ? t("You") : me.username} />
            {duels !== undefined && <Words quiet numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{duels === 0 ? t("No duel yet") : profile ? t("{duels} since {month}", { duels: played, month: formatSince(profile.member_since) }) : t("{duels} so far", { duels: played })}</Words>}
          </View>
        </View>
      )}
      {(!me || !playlists) && <Missing of={[asked, mine]} />}
      {/* Only once there is something to keep. */}
      {me?.is_guest && duels !== undefined && duels > 0 && (
        <View style={styles.keep}>
          <Button title={t("Create an account to keep it all")} onPress={() => router.push("/account")} />
        </View>
      )}
      {playlists && records.length === 0 && <FirstRecord playlists={playlists} />}
      {/* Some are won before any record. */}
      {playlists && records.length === 0 && skins.length > 0 && <Skins />}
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
    <Pressable accessibilityRole="button" accessibilityLabel={t("Change my picture")} onPress={() => router.push("/settings/picture")} style={({ pressed }) => pressed && styles.pressed}>
      <Face person={me} size={84} />
      <View style={styles.pencil}>
        <Icon name="pencil" size={16} />
      </View>
    </Pressable>
  );
}

function Records({ all, skin }: { all: Playlist[]; skin: string | null | undefined }) {
  const router = useRouter();
  const more = all.length > ON_PAGE ? { title: t("See all {n}", { n: all.length }), onPress: () => router.push("/records") } : undefined;
  return (
    <Part title={t("My records")} more={more}>
      <Wall all={all.slice(0, ON_PAGE)} skin={skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Part>
  );
}

/** What they are for, and the way to all of them. */
function Skins() {
  const { names } = useNewSkins({ isOnlyTold: true });
  const open = useOpenNew();
  // Home has just asked for them, as the app opens: once is enough.
  const { data: skins } = useQuery({ ...skinsQuery, staleTime: 30_000 });
  if (!skins) return null;
  const found = skins.filter(({ name, is_earned }) => is_earned && name !== "classic" && isKnown(name)).map(({ name }) => name);
  const mine = [...names, ...found.filter((name) => !names.includes(name))];
  // With nothing found yet, what there is to find.
  const shown = mine.length >= 3 ? mine : [...mine, ...skins.filter((skin) => !skin.is_earned && isKnown(skin.name)).map(({ name }) => name)];
  return (
    <Part title={t("My skins")}>
      <Pressable accessibilityRole="button" onPress={() => open(names)} style={({ pressed }) => [styles.skins, pressed && styles.shrunk]}>
        <Fan names={shown} />
        <View style={styles.beside}>
          <Words>{names.length > 0 ? t("You found new ones") : t("Give your records another look")}</Words>
          <Pill title={t("See my skins")} />
        </View>
      </Pressable>
    </Part>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 4, paddingHorizontal: SIDE },
  name: { flex: 1, minWidth: 0, gap: 4 },
  pencil: { position: "absolute", right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, boxShadow: `0 0 0 3px ${colors.page}` },
  pressed: { opacity: 0.6 },
  keep: { paddingTop: 22, paddingHorizontal: SIDE },
  skins: { flexDirection: "row", alignItems: "center", gap: 22, marginHorizontal: 16, paddingVertical: 20, paddingHorizontal: 22, borderRadius: 26, backgroundColor: colors.card },
  shrunk: { transform: [{ scale: 0.98 }] },
  beside: { flex: 1, gap: 14 },
});
