import { api, type DeezerProfile } from "@choosy/shared/api";
import { normalize } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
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

const PARTS = { albums: phrase("Albums"), playlists: phrase("Playlists"), followed: phrase("Followed playlists") };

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
          <Button title={t("Try again")} onPress={() => void refetch()} />
          <Button title={t("Another profile")} kind="calm" onPress={() => setChanging(true)} />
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
    <Over title={t("From Deezer")} onBack={onBack}>
      <View style={styles.form}>
        <Words quiet>{t("In the Deezer app, open your profile, touch the share button and copy the link. Then paste it here.")}</Words>
        <Field
          label={t("Link of my profile")}
          value={link}
          onChangeText={(text) => {
            if (open.error) open.reset();
            setLink(text);
          }}
          placeholder="https://www.deezer.com/profile/…" // not shown
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={() => link.trim() && submit()}
          error={open.error?.message}
        />
        <Button title={t("See my music")} isBusy={open.isPending} isOff={!link.trim()} onPress={submit} />
        <Words kind="small" quiet>
          {t("A link of one album or one playlist works too. Only what is public on Deezer can be seen.")}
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
      { part: "albums" as const, items: pickable(profile.albums) },
      { part: "playlists" as const, items: pickable(profile.playlists.filter((p) => !p.is_followed)) },
      { part: "followed" as const, items: pickable(profile.playlists.filter((p) => p.is_followed)) },
    ].filter(({ items }) => items.length > 0);
  }, [profile, playlists]);
  const [shown, setShown] = useState(groups[0]?.part);
  const names = groups.map(({ part }) => t(PARTS[part]));
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const items = (groups.find(({ part }) => part === shown)?.items ?? []).filter((l) => normalize(`${l.title} ${l.author ?? ""}`).includes(needle));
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
          label: t("More"),
          choices: [
            { title: t("Another profile"), symbol: "person.crop.circle", onPress: onChange },
            { title: t("Forget this profile"), symbol: "trash", isDangerous: true, onPress: () => ask({ title: t("Forget this profile?"), detail: t("What you already ranked stays."), yes: t("Forget") }, () => forget.mutate()) },
          ],
        },
      ]}
    >
      <PickWall
        items={items}
        most={MOST}
        hasNames
        empty={<Words style={styles.none}>{groups.length === 0 ? t("This profile has no favourite album nor public playlist") : t("Nothing matches “{text}” here", { text: search.trim() })}</Words>}
        header={
          <View style={[styles.head, { paddingTop: top + OVER_HEAD + 8 }]}>
            <View style={styles.title}>
              <Words kind="title">{t("What do you want to rank?")}</Words>
              <Words quiet>{t("From {name} on Deezer", { name: profile.name })}</Words>
            </View>
            {profile.albums.length + profile.playlists.length >= SEARCH_FROM && <Seek value={search} onChange={setSearch} hint={t("Title or artist")} label={t("Search in this profile")} style={styles.seek} />}
            {groups.length > 1 && <Chips among={names} value={shown ? t(PARTS[shown]) : ""} onChange={(name) => setShown(groups[names.indexOf(name)]?.part)} />}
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
