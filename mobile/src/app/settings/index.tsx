import { api, type User } from "@choosy/shared/api";
import { FEEDBACK } from "@choosy/shared/feedback";
import { LANGUAGES, t, useLanguage } from "@choosy/shared/i18n";
import { NETWORKS } from "@choosy/shared/networks";
import { blockedQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { VISIBILITIES } from "@choosy/shared/visibility";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ask } from "@/design/ask";
import { Button } from "@/design/button";
import { Face } from "@/design/face";
import { Halves } from "@/design/halves";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { OnOff } from "@/design/on-off";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { chooseLanguage } from "@/device/language";
import { useNotices } from "@/device/notices";
import { showNumbers, useNumbers } from "@/device/numbers";
import { useNoticeSwitches } from "@/device/own-notices";
import { signOut } from "@/device/sign-out";
import { SITE } from "@/device/site";
import { Over } from "@/pages/over";

const next = <Icon name="next" size={20} color={colors.quiet} />;

export default function Settings() {
  const router = useRouter();
  const asked = useMe();
  const me = asked.data;
  const { data: playlists } = useQuery(playlistsQuery);
  if (!me) return <Over title={t("Settings")}><Missing of={[asked]} /></Over>;
  const leave = () =>
    me.is_guest && playlists?.length ? ask({ title: t("Lose your rankings?"), detail: t("Without an account, nothing can bring them back."), yes: t("Sign out") }, signOut) : signOut();
  return (
    <Over title={t("Settings")}>
      {me.is_guest ? (
        <View style={styles.keep}>
          <Words kind="heading">{t("Keep what you rank")}</Words>
          <Words quiet>{t("With an account, you find it on any phone and on the site, and your friends can compare with you.")}</Words>
          <Button title={t("Create an account")} onPress={() => router.push("/account")} />
          <Button title={t("I already have one")} kind="calm" onPress={() => router.push("/sign-in")} />
        </View>
      ) : (
        <>
          <Row before={<Face person={me} size={58} />} title={me.username} detail={me.email} after={next} onPress={() => router.push("/settings/account")} />
          <Ratings />
          <Part title={t("Who sees my page")}>
            <Privacy me={me} />
          </Part>
          <Part title={t("Where to write to me")}>
            {NETWORKS.map(({ key, label, logo }) => (
              <Row
                key={key}
                before={
                  <Svg width={24} height={24} viewBox="0 0 24 24">
                    <Path d={logo} fill={me[key] ? colors.text : colors.quiet} />
                  </Svg>
                }
                title={me[key] ?? label}
                detail={me[key] ? label : t("Not given")}
                after={next}
                onPress={() => router.push({ pathname: "/settings/network", params: { key } })}
              />
            ))}
          </Part>
        </>
      )}
      {me.is_guest && <Ratings />}
      <Notified />
      {!me.is_guest && <Blocked />}
      <Spoken />
      <Part title={t("Ideas and help")}>
        {(["idea", "problem"] as const).map((kind) => (
          <Row key={kind} title={t(FEEDBACK[kind].title)} detail={t(FEEDBACK[kind].ask)} after={next} onPress={() => router.push({ pathname: "/settings/feedback", params: { kind } })} />
        ))}
      </Part>
      <View style={styles.part}>
        <Row title={t("How it works")} detail={t("Where the ratings and the records come from")} after={next} onPress={() => router.push("/how-it-works")} />
        <Row title={t("Privacy")} detail={t("What Choosy keeps, and for how long")} after={next} onPress={() => void Linking.openURL(`${SITE}/privacy`)} />
      </View>
      <View style={styles.end}>
        <Button title={t("Sign out")} kind="calm" onPress={leave} />
        {!me.is_guest && (
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings/delete")} style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
            <Words style={styles.danger}>{t("Delete my account")}</Words>
          </Pressable>
        )}
      </View>
    </Over>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      <Words accessibilityRole="header" style={styles.name}>
        {title}
      </Words>
      {children}
    </View>
  );
}

function Ratings() {
  return (
    <View style={styles.part}>
      <OnOff title={t("Show the ratings")} detail={t("The rating of each song, and what each duel changes.")} value={useNumbers()} onChange={showNumbers} />
    </View>
  );
}

function Privacy({ me }: { me: User }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (change: Partial<Pick<User, "visibility" | "is_suggested">>) => api.updateMe(change),
    onMutate: (change) => {
      const before = client.getQueryData(meQuery.queryKey);
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, ...change });
      return before;
    },
    onError: ({ message }, _, before) => {
      client.setQueryData(meQuery.queryKey, before);
      say(message);
    },
  });
  return (
    <>
      <Halves among={{ public: t(VISIBILITIES.public.name), friends: t(VISIBILITIES.friends.name), private: t(VISIBILITIES.private.name) }} value={me.visibility} onChange={(visibility) => save.mutate({ visibility })} />
      <Words kind="small" quiet style={styles.said}>
        {t(VISIBILITIES[me.visibility].about)}
      </Words>
      {me.visibility !== "private" && (
        <View style={styles.suggested}>
          <OnOff title={t("Suggest me to other people")} value={me.is_suggested} onChange={(is_suggested) => save.mutate({ is_suggested })} />
        </View>
      )}
    </>
  );
}

function Spoken() {
  return (
    <Part title={t("Language")}>
      <Halves among={LANGUAGES} value={useLanguage()} onChange={chooseLanguage} />
    </Part>
  );
}

/** One line: what they are about has its own page. */
function Notified() {
  const router = useRouter();
  const { permission } = useNotices();
  const { friends, music } = useNoticeSwitches();
  if (!permission) return null;
  const state = permission === "yes" && (friends || music) ? t("On // the notifications") : t("Off // the notifications");
  return (
    <View style={styles.part}>
      <Row title={t("Notifications")} state={state} after={<View style={styles.state}><Words quiet>{state}</Words>{next}</View>} onPress={() => router.push("/settings/notifications")} />
    </View>
  );
}

function Blocked() {
  const client = useQueryClient();
  const { data: people } = useQuery(blockedQuery);
  const unblock = useMutation({
    mutationFn: api.unblock,
    onSuccess: () => client.invalidateQueries(),
    onError: ({ message }) => say(message),
  });
  if (!people?.length) return null;
  return (
    <Part title={t("Blocked")}>
      {people.map((person) => (
        <Row
          key={person.user_id}
          before={<Face person={person} size={44} />}
          title={person.username}
          after={
            <Pressable accessibilityRole="button" accessibilityLabel={t("Unblock {name}", { name: person.username })} onPress={() => unblock.mutate(person.user_id)} style={styles.unblock}>
              <Words kind="strong">{t("Unblock")}</Words>
            </Pressable>
          }
        />
      ))}
    </Part>
  );
}

const styles = StyleSheet.create({
  keep: { gap: 12, marginHorizontal: SIDE, padding: 20, borderRadius: 26, backgroundColor: colors.card },
  part: { paddingTop: 26 },
  name: { paddingHorizontal: SIDE, paddingBottom: 10, fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.quiet },
  said: { paddingTop: 10, paddingHorizontal: SIDE },
  suggested: { paddingTop: 8 },
  state: { flexDirection: "row", alignItems: "center", gap: 6 },
  unblock: { height: 44, justifyContent: "center", paddingLeft: 12 },
  end: { gap: 6, paddingTop: 34, paddingHorizontal: SIDE },
  delete: { height: 52, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  danger: { color: colors.danger },
});
