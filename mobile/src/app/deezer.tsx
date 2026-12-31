import { api, type DeezerProfile } from "@choosy/shared/api";
import { normalize, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { deezerIdIn } from "@choosy/shared/kinds";
import { deezerProfileQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { duelsForRecords } from "@choosy/shared/rules";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useDeferredValue, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/design/ask";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { Halves } from "@/design/halves";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { openDeezerApp } from "@/device/deezer";
import { opensOn } from "@/music/deezer-opens";
import { DeezerSteps, Someone } from "@/music/deezer-steps";
import { PickWall, type Pickable } from "@/music/pick-wall";
import { copiedLink, PrivateProfile, useOpenLink } from "@/pages/from-link";
import { useGoBack } from "@/pages/go-home";
import { Question } from "@/first/question";
import { Over, OVER_HEAD } from "@/pages/over";
import { useSharedValue } from "react-native-reanimated";

/** Some at a time: each one asks Deezer, and the server allows a few more in a minute. */
const MOST = 20;
/** Up to there, the whole wall is seen at a glance. */
const SEARCH_FROM = 13;
/** From that many songs, it is said what ranking them takes. */
const LONG = 100;

/** What there is to know of the songs they love before ranking them. */
function saidOfLoved(nb: number) {
  const songs = plural(nb, "song");
  if (nb < LONG) return songs;
  return t("{songs}: gold takes about {duels}. You can start anyway and stop whenever you like, your ranking is kept.", { songs, duels: plural(duelsForRecords(nb)[0]!.duels, "duel") });
}

/** What someone has on Deezer, to pick what they want to rank. */
export default function FromDeezer() {
  const { data: me } = useMe();
  const isKnown = me?.deezer_profile_id != null;
  const [isChanging, setChanging] = useState(false);
  const { data: profile, error, refetch } = useQuery({ ...deezerProfileQuery, enabled: isKnown });
  if (me && (!isKnown || isChanging)) return <WhoAmI onDone={() => setChanging(false)} onBack={isKnown ? () => setChanging(false) : undefined} />;
  const refresh = async () => {
    const { error } = await refetch();
    if (error) say(error.message);
  };
  if (profile) return <Everything key={profile.deezer_id} profile={profile} onRefresh={refresh} onChange={() => setChanging(true)} />;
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

/**
 * Whose music: Deezer lets nobody sign in from another app any more, all there is is the link of a profile, which has to be public. That is asked
 * first, or one would do everything for nothing. Whoever does not know tries: a link that is refused is kept, and opened again once it can be.
 * Whoever says that it is private does all of it in one visit: the number of the account is beside the setting to change.
 */
function WhoAmI({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const leave = useGoBack();
  const { refused: sent } = useLocalSearchParams<{ refused?: string }>();
  const [refused, setRefused] = useState(sent);
  const [step, setStep] = useState<"asked" | "public" | "link">(sent ? "public" : onBack ? "link" : "asked");
  const open = useOpenLink();
  const bring = (text: string) =>
    open.mutate(text, {
      onSuccess: onDone,
      onError: (error) => {
        if (!(error instanceof PrivateProfile)) return;
        open.reset();
        setRefused(text);
        if (step === "public") return say(t("Deezer still says that it is private"));
        setStep("public");
      },
    });
  if (step === "asked")
    return (
      <Question title={t("Is your Deezer profile public?")} words={t("Choosy can see nothing of a private profile.")} picture={<PrivateOrNot />} onBack={leave}>
        <Button title={t("Yes, it is public")} onPress={() => setStep("link")} />
        <Button title={t("No, it is private")} kind="calm" onPress={() => setStep("public")} />
        <Button title={t("I don’t know")} kind="plain" onPress={() => setStep("link")} />
      </Question>
    );
  if (step === "public")
    return (
      <Over title={t("Make your profile public")} onBack={() => (refused ? setStep("link") : setStep("asked"))}>
        {refused ? (
          <OpenAgain isBusy={open.isPending} error={open.error} onAgain={() => bring(refused)} />
        ) : (
          <GoAndPaste to="public" isBusy={open.isPending} error={open.error} onChange={open.reset} onPasted={bring} />
        )}
      </Over>
    );
  return (
    <Over title={t("From Deezer")} onBack={onBack ?? (() => setStep("asked"))} endsAboveKeyboard>
      <GoAndPaste to="link" isBusy={open.isPending} error={open.error} onChange={open.reset} onPasted={bring} />
    </Over>
  );
}

const PrivateOrNot = () => (
  <View style={styles.profile}>
    <Someone size={132} />
    <View style={styles.lock}>
      <Icon name="lock" size={28} />
    </View>
  </View>
);

/** What was already copied waits for the profile to be public: only that is left to do. */
function OpenAgain({ isBusy, error, onAgain }: { isBusy: boolean; error: Error | null; onAgain: () => void }) {
  const [wentThere, setWentThere] = useState(false);
  return (
    <View style={styles.form}>
      <Words quiet>{t("Yours is private. Once it is public, Choosy opens it: nothing to copy again.")}</Words>
      <View style={styles.steps}>
        <DeezerSteps to="public again" />
      </View>
      <Button title={t("Open Deezer")} icon="deezer" kind={wentThere ? "calm" : "main"} onPress={() => (openDeezerApp(), setWentThere(true))} />
      <Button title={t("It is public now")} icon="check" kind={wentThere ? "main" : "calm"} isBusy={isBusy} onPress={onAgain} />
      {error && <Words style={styles.center}>{error.message}</Words>}
    </View>
  );
}

interface GoAndPasteProps {
  to: "link" | "public";
  isBusy: boolean;
  error: Error | null;
  onChange: () => void;
  onPasted: (text: string) => void;
}

/**
 * One visit to Deezer, and what was copied there: the link of a profile, or the number of the account. Nothing to type, unless the phone does
 * not let Choosy read it. A link sent from Deezer itself opens Choosy again.
 */
function GoAndPaste({ to, isBusy, error, onChange, onPasted }: GoAndPasteProps) {
  const isLink = to === "link";
  const [wentThere, setWentThere] = useState(false);
  const [isTyped, setTyped] = useState(false);
  const [typed, setText] = useState("");
  const paste = async () => {
    const text = await (isLink ? copiedLink() : copiedLink((copied) => deezerIdIn(copied) !== undefined));
    if (text) return onPasted(text);
    setTyped(true);
  };
  const missing = isLink ? t("No link found. Copy the one of your profile on Deezer, or paste it here") : t("No number found. Copy the one of your account on Deezer, or paste it here");
  return (
    <View style={styles.form}>
      <Words quiet>{isLink ? t("Send the link of your profile to Choosy, from the app of Deezer.") : t("In the app of Deezer. You can make it private again after.")}</Words>
      <View style={styles.steps}>
        <DeezerSteps to={to} />
      </View>
      {/* The next thing to do is the one in colour. */}
      <Button title={t("Open Deezer")} icon="deezer" kind={wentThere || isTyped ? "calm" : "main"} onPress={() => (openDeezerApp(), setWentThere(true))} />
      {isTyped ? (
        <>
          <Field
            label={isLink ? t("Link of my profile") : t("My Deezer ID")}
            value={typed}
            onChangeText={(text) => {
              if (error) onChange();
              setText(text);
            }}
            placeholder={isLink ? "https://link.deezer.com/s/…" : "123456789"} // not shown
            keyboardType={isLink ? "url" : "numbers-and-punctuation"}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => typed.trim() && onPasted(typed)}
            error={error?.message ?? (typed ? undefined : missing)}
          />
          <Button title={t("See my music")} isBusy={isBusy} isOff={!typed.trim()} onPress={() => onPasted(typed)} />
        </>
      ) : (
        <>
          <Button title={isLink ? t("Paste the link") : t("Paste my ID")} icon={isLink ? "link" : "paste"} kind={wentThere ? "main" : "calm"} isBusy={isBusy} onPress={() => void paste()} />
          {error && <Words style={styles.center}>{error.message}</Words>}
        </>
      )}
    </View>
  );
}

function Everything({ profile, onRefresh, onChange }: { profile: DeezerProfile; onRefresh: () => Promise<void>; onChange: () => void }) {
  const { top } = useSafeAreaInsets();
  const client = useQueryClient();
  const scrolled = useSharedValue(0);
  const { data: playlists } = useQuery(playlistsQuery);
  const groups = useMemo(() => {
    const mine = new Set(playlists?.filter((p) => p.role === "owner").map((p) => `${p.kind}/${p.deezer_id}`));
    const pickable = (list: DeezerProfile["albums"]): Pickable[] =>
      list.map((l) => ({ kind: l.kind, id: l.deezer_id, title: l.title, author: l.author, cover: l.picture_big ?? l.picture_med, isLoved: l.is_loved, isMine: mine.has(`${l.kind}/${l.deezer_id}`) }));
    const loved = profile.playlists.find((p) => p.is_loved);
    return {
      albums: pickable(profile.albums),
      loved: loved && { item: { ...pickable([loved])[0]!, title: t("Loved tracks // on Deezer") }, words: saidOfLoved(loved.nb_tracks) },
      own: pickable(profile.playlists.filter((p) => !p.is_followed && p !== loved)),
      followed: pickable(profile.playlists.filter((p) => p.is_followed)),
    };
  }, [profile, playlists]);
  const nbPlaylists = (groups.loved ? 1 : 0) + groups.own.length + groups.followed.length;
  const hasBoth = groups.albums.length > 0 && nbPlaylists > 0;
  const [kind, setKind] = useState<"albums" | "playlists">(opensOn(groups.albums.length, nbPlaylists, groups.loved !== undefined));
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const found = (list: Pickable[]) => list.filter((l) => normalize(`${l.title} ${l.author ?? ""}`).includes(needle));
  const shown = found(kind === "albums" ? groups.albums : groups.own);
  const followed = kind === "playlists" ? found(groups.followed) : [];
  const loved = kind === "playlists" && groups.loved && found([groups.loved.item]).length > 0 ? groups.loved : undefined;
  const isEmpty = !loved && shown.length + followed.length === 0;
  const text = search.trim();
  const empty =
    !groups.albums.length && !nbPlaylists
      ? t("No favourite album nor public playlist here. Make your playlists public on Deezer, and they will show.")
      : kind === "playlists" || !nbPlaylists
        ? t("Nothing matches “{text}”. If it is a private playlist, make it public on Deezer and it will show here.", { text })
        : t("Nothing matches “{text}” here", { text });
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
        first={loved}
        items={shown}
        // Those of others come after mine, not behind one more choice.
        after={kind === "playlists" ? { title: t("Followed playlists"), items: followed } : undefined}
        most={MOST}
        hasNames
        pull={{ at: scrolled, onRefresh, top: top + OVER_HEAD }}
        empty={<Words style={styles.none}>{empty}</Words>}
        header={
          <View style={[styles.head, { paddingTop: top + OVER_HEAD + 8 }]}>
            <View style={styles.title}>
              <Words kind="title">{t("What do you want to rank?")}</Words>
              <Words quiet>{t("From {name} on Deezer", { name: profile.name })}</Words>
            </View>
            {profile.albums.length + profile.playlists.length >= SEARCH_FROM && <Seek value={search} onChange={setSearch} hint={t("Title or artist")} label={t("Search in this profile")} style={styles.seek} />}
            {/* How many there are: one would not think of looking behind a name alone. */}
            {hasBoth && <Halves among={{ playlists: `${t("Playlists")} (${nbPlaylists})`, albums: `${t("Albums")} (${groups.albums.length})` }} value={kind} onChange={setKind} />}
          </View>
        }
        footer={
          <View style={styles.more}>
            {/* When there is nothing, what is said in its place says it already. */}
            {(kind === "playlists" || !nbPlaylists) && !isEmpty && (
              <Words kind="small" quiet style={styles.center}>
                {t("A playlist is missing? Make it public on Deezer, and it will show here.")}
              </Words>
            )}
            {hasBoth && !needle && <Button title={kind === "albums" ? t("See my playlists") : t("See my albums")} kind="calm" onPress={() => setKind(kind === "albums" ? "playlists" : "albums")} />}
          </View>
        }
      />
    </Over>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, paddingHorizontal: SIDE },
  steps: { paddingTop: 16, paddingBottom: 20 },
  center: { textAlign: "center" },
  profile: { borderRadius: 66, backgroundColor: colors.purple },
  lock: { position: "absolute", right: -10, bottom: -6, width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, borderWidth: 5, borderColor: colors.page },
  wait: { padding: 40 },
  head: { gap: 16, paddingBottom: 16 },
  title: { gap: 4, paddingHorizontal: SIDE },
  seek: { marginHorizontal: SIDE },
  more: { gap: 18, paddingTop: 28, paddingHorizontal: SIDE },
  none: { padding: 30, textAlign: "center" },
});
