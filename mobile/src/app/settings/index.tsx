import { GUEST_KEPT, HIDDEN_BY_APPLE, isHiddenByApple } from "@choosy/shared/account";
import type { User } from "@choosy/shared/api";
import { useMyChange, useUnblock } from "@choosy/shared/changes";
import { FEEDBACK } from "@choosy/shared/feedback";
import { LANGUAGES, t, useLanguage } from "@choosy/shared/i18n";
import { blockedQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { closesAt, OPEN_HOURS, sayOpenUntil, VISIBILITIES } from "@choosy/shared/visibility";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Linking, StyleSheet, View } from "react-native";
import { ask } from "@/design/ask";
import { Button, LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { ChoiceLine, Group, Line, SwitchLine } from "@/design/group";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { TILE_CORNER } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { chooseLanguage } from "@/device/language";
import { useNotices } from "@/device/notices";
import { showNumbers, useNumbers } from "@/device/numbers";
import { useNoticeSwitches } from "@/device/own-notices";
import { signOut } from "@/device/sign-out";
import { SITE } from "@/device/site";
import { Over } from "@/pages/over";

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
          <Words quiet>{t(GUEST_KEPT)}</Words>
          <Button title={t("Create an account")} onPress={() => router.push("/account")} />
          <Button title={t("I already have one")} kind="calm" onPress={() => router.push("/sign-in")} />
        </View>
      ) : (
        <>
          <Group>
            <Line before={<Face person={me} size={52} />} title={me.username} detail={isHiddenByApple(me.email) ? t(HIDDEN_BY_APPLE) : me.email} onPress={() => router.push("/settings/account")} />
          </Group>
          <Privacy me={me} />
          <Blocked />
        </>
      )}
      <ThisPhone />
      <Group hasIcons>
        <Line icon="question" title={t("How it works")} onPress={() => router.push("/how-it-works")} />
        {(["idea", "problem"] as const).map((kind) => (
          <Line key={kind} icon={kind === "idea" ? "idea" : "talk"} title={t(FEEDBACK[kind].title)} onPress={() => router.push({ pathname: "/settings/feedback", params: { kind } })} />
        ))}
        <Line icon="lock" title={t("Privacy")} after={<Icon name="out" size={18} color={colors.quiet} />} onPress={() => void Linking.openURL(`${SITE}/privacy`)} />
      </Group>
      {me.is_admin && (
        <Group hasIcons>
          <Line icon="chart" title={t("Admin")} onPress={() => router.push("/admin")} />
        </Group>
      )}
      <Group hasIcons>
        <Line icon="leave" title={t("Sign out")} isDeed onPress={leave} />
      </Group>
    </Over>
  );
}

/** What others see of me. The sentence says what the choice does. */
function Privacy({ me }: { me: User }) {
  const change = useMyChange();
  const end = closesAt(me);
  const { public: everyone, friends, private: nobody } = VISIBILITIES;
  return (
    <Group hasIcons note={end ? undefined : t(VISIBILITIES[me.visibility].about)}>
      <ChoiceLine icon="eye" title={t("Who sees my page")} among={{ public: t(everyone.name), friends: t(friends.name), private: t(nobody.name) }} chosen={me.visibility} onChange={(visibility) => change({ visibility })} />
      {me.visibility !== "public" &&
        (end ? (
          <Line icon="world" title={sayOpenUntil(end)} after={<LittleButton title={t("Close")} label={t("Close my page now")} kind="calm" onPress={() => change({ open_hours: 0 })} />} />
        ) : (
          <Line icon="world" title={t("Open it to everyone for {n} hours", { n: OPEN_HOURS })} isDeed onPress={() => change({ open_hours: OPEN_HOURS })} />
        ))}
      {me.visibility !== "private" && <SwitchLine icon="add" title={t("Suggest me to other people")} isOn={me.is_suggested} onChange={(is_suggested) => change({ is_suggested })} />}
    </Group>
  );
}

/** Kept here, whoever signs in. What the notifications are about has its own page. */
function ThisPhone() {
  const router = useRouter();
  const { permission } = useNotices();
  const { friends, music, day } = useNoticeSwitches();
  const isTold = permission === "yes" && (friends || music || day);
  const hasNumbers = useNumbers();
  const language = useLanguage();
  return (
    <Group hasIcons>
      <SwitchLine icon="figures" title={t("Show the ratings")} isOn={hasNumbers} onChange={showNumbers} />
      {permission && <Line icon="bell" title={t("Notifications")} value={isTold ? t("On // the notifications") : t("Off // the notifications")} isWhole onPress={() => router.push("/settings/notifications")} />}
      <ChoiceLine icon="world" title={t("Language")} among={LANGUAGES} chosen={language} onChange={chooseLanguage} />
    </Group>
  );
}

function Blocked() {
  const { data: people } = useQuery(blockedQuery);
  const unblock = useUnblock();
  if (!people?.length) return null;
  return (
    <Group title={t("Blocked")}>
      {people.map((person) => (
        <Line
          key={person.user_id}
          before={<Face person={person} size={36} />}
          title={person.username}
          after={<LittleButton title={t("Unblock")} label={t("Unblock {name}", { name: person.username })} kind="calm" onPress={() => unblock(person.user_id)} />}
        />
      ))}
    </Group>
  );
}

const styles = StyleSheet.create({
  keep: { gap: 12, marginHorizontal: 16, marginBottom: 24, padding: SIDE, borderRadius: TILE_CORNER, backgroundColor: colors.card },
});
