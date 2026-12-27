import { api, type DeezerProfile } from "@choosy/shared/api";
import { normalize } from "@choosy/shared/format";
import { deezerProfileQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/design/ask";
import { Button } from "@/design/button";
import { Chips } from "@/design/chips";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { PickWall, type Pickable } from "@/music/pick-wall";
import { useOpenLink } from "@/pages/from-link";
import { Over, OVER_HEAD } from "@/pages/over";
import { useSharedValue } from "react-native-reanimated";

/** Some at a time: each one asks Deezer, and the server allows a few more in a minute. */
const MOST = 20;
/** Up to there, the whole wall is seen at a glance. */
const SEARCH_FROM = 13;

/** What someone has on Deezer, to pick what they want to rank. */
export default function FromDeezer() {
  const { data: me } = useMe();
  const isKnown = me?.deezer_profile_id != null;
  const [isChanging, setChanging] = useState(false);
  const { data: profile, error, refetch } = useQuery({ ...deezerProfileQuery, enabled: isKnown });
  if (me && (!isKnown || isChanging)) return <WhoAmI onDone={() => setChanging(false)} onBack={isKnown ? () => setChanging(false) : undefined} />;
  if (profile) return <Everything key={profile.deezer_id} profile={profile} onChange={() => setChanging(true)} />;
  return (
    <Over>
      {error ? (
        <View style={styles.form}>
          <Words>{error.message}</Words>
          <Button title="Try again" onPress={() => void refetch()} />
          <Button title="Another profile" kind="calm" onPress={() => setChanging(true)} />
        </View>
      ) : (
        <ActivityIndicator color={colors.text} style={styles.wait} />
      )}
    </Over>
  );
}

/** The link of a profile: Deezer lets nobody sign in from another app any more. */
function WhoAmI({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const [link, setLink] = useState("");
  const open = useOpenLink();
  const submit = () => open.mutate(link, { onSuccess: onDone });
  return (
    <Over title="From Deezer" onBack={onBack}>
      <View style={styles.form}>
        <Words quiet>In the Deezer app, open your profile, touch the share button and copy the link. Then paste it here.</Words>
        <Field
          label="Link of my profile"
          value={link}
          onChangeText={(text) => {
            if (open.error) open.reset();
            setLink(text);
          }}
          placeholder="https://www.deezer.com/profile/…"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={() => link.trim() && submit()}
          error={open.error?.message}
        />
        <Button title="See my music" isBusy={open.isPending} isOff={!link.trim()} onPress={submit} />
        <Words kind="small" quiet>
          A link of one album or one playlist works too. Only what is public on Deezer can be seen.
        </Words>
      </View>
    </Over>
  );
}

function Everything({ profile, onChange }: { profile: DeezerProfile; onChange: () => void }) {
  const { top } = useSafeAreaInsets();
  const client = useQueryClient();
  const scrolled = useSharedValue(0);
  const { data: playlists } = useQuery(playlistsQuery);
  const groups = useMemo(() => {
    const mine = new Set(playlists?.filter((p) => p.role === "owner").map((p) => `${p.kind}/${p.deezer_id}`));
    const pickable = (list: DeezerProfile["albums"]): Pickable[] =>
      list.map((l) => ({ kind: l.kind, id: l.deezer_id, title: l.title, author: l.author, cover: l.picture_big ?? l.picture_med, isMine: mine.has(`${l.kind}/${l.deezer_id}`) }));
    return [
      { name: "Albums", items: pickable(profile.albums) },
      { name: "Playlists", items: pickable(profile.playlists.filter((p) => !p.is_followed)) },
      { name: "Followed playlists", items: pickable(profile.playlists.filter((p) => p.is_followed)) },
    ].filter(({ items }) => items.length > 0);
  }, [profile, playlists]);
  const [shown, setShown] = useState(groups[0]?.name ?? "");
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const items = (groups.find(({ name }) => name === shown)?.items ?? []).filter((l) => normalize(`${l.title} ${l.author ?? ""}`).includes(needle));
  const forget = useMutation({
    mutationFn: api.forgetDeezerProfile,
    onSuccess: () => {
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, deezer_profile_id: null });
      client.removeQueries({ queryKey: deezerProfileQuery.queryKey });
    },
    onError: ({ message }) => say(message),
  });
  return (
    <Over
      scrolled={scrolled}
      buttons={[
        {
          icon: "more",
          label: "More",
          choices: [
            { title: "Another profile", symbol: "person.crop.circle", onPress: onChange },
            { title: "Forget this profile", symbol: "trash", isDangerous: true, onPress: () => ask({ title: "Forget this profile?", detail: "What you already ranked stays.", yes: "Forget" }, () => forget.mutate()) },
          ],
        },
      ]}
    >
      <PickWall
        items={items}
        most={MOST}
        hasNames
        empty={<Words style={styles.none}>{groups.length === 0 ? "This profile has no favourite album nor public playlist" : `Nothing matches “${search.trim()}” here`}</Words>}
        header={
          <View style={[styles.head, { paddingTop: top + OVER_HEAD + 8 }]}>
            <View style={styles.title}>
              <Words kind="title">What do you want to rank?</Words>
              <Words quiet>From {profile.name} on Deezer</Words>
            </View>
            {profile.albums.length + profile.playlists.length >= SEARCH_FROM && <Seek value={search} onChange={setSearch} hint="Title or artist" label="Search in this profile" style={styles.seek} />}
            {groups.length > 1 && <Chips among={groups.map(({ name }) => name)} value={shown} onChange={setShown} />}
          </View>
        }
      />
    </Over>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, paddingHorizontal: SIDE },
  wait: { padding: 40 },
  head: { gap: 16, paddingBottom: 16 },
  title: { gap: 4, paddingHorizontal: SIDE },
  seek: { marginHorizontal: SIDE },
  none: { padding: 30, textAlign: "center" },
});
