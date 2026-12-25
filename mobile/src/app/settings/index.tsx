import { api, type User, type Visibility } from "@choosy/shared/api";
import { CONTACT } from "@choosy/shared/contact";
import { NETWORKS } from "@choosy/shared/networks";
import { blockedQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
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
import { useNotices } from "@/device/notices";
import { showNumbers, useNumbers } from "@/device/numbers";
import { noticeSwitches, useNoticeSwitches } from "@/device/own-notices";
import { signOut } from "@/device/sign-out";
import { SITE } from "@/device/site";
import { Over } from "@/pages/over";

const WHO: Record<Visibility, string> = { public: "Everyone", friends: "Friends", private: "Nobody" };
const SEEN: Record<Visibility, string> = {
  public: "Your name, your favourites and your rankings, except those you hide.",
  friends: "Your friends see your favourites and your rankings, except those you hide. On the map of tastes, the others see a dot without a name.",
  private: "Even your friends only see your name. On the map of tastes, you are a dot without a name.",
};
const next = <Icon name="next" size={20} color={colors.quiet} />;

export default function Settings() {
  const router = useRouter();
  const hasNumbers = useNumbers();
  const asked = useMe();
  const me = asked.data;
  const { data: playlists } = useQuery(playlistsQuery);
  if (!me) return <Over title="Settings"><Missing of={[asked]} /></Over>;
  const leave = () =>
    me.is_guest && playlists?.length ? ask({ title: "Lose your rankings?", detail: "Without an account, nothing can bring them back.", yes: "Sign out" }, signOut) : signOut();
  return (
    <Over title="Settings">
      {me.is_guest ? (
        <View style={styles.keep}>
          <Words kind="heading">Keep what you rank</Words>
          <Words quiet>With an account, you find it on any phone and on the site, and your friends can compare with you.</Words>
          <Button title="Create an account" onPress={() => router.push("/account")} />
          <Button title="I already have one" kind="calm" onPress={() => router.push("/sign-in")} />
        </View>
      ) : (
        <>
          <Row before={<Face person={me} size={58} />} title={me.username} detail={me.email} after={next} onPress={() => router.push("/settings/account")} />
          <Row title="Password" detail={me.has_password === false ? "None: you sign in with Apple" : undefined} after={next} onPress={() => router.push("/settings/password")} />
          <Part title="Who sees my page">
            <Privacy me={me} />
          </Part>
          <Part title="Where to write to me">
            {NETWORKS.map(({ key, label, logo }) => (
              <Row
                key={key}
                before={
                  <Svg width={24} height={24} viewBox="0 0 24 24">
                    <Path d={logo} fill={me[key] ? colors.text : colors.quiet} />
                  </Svg>
                }
                title={me[key] ?? label}
                detail={me[key] ? label : "Not given"}
                after={next}
                onPress={() => router.push({ pathname: "/settings/network", params: { key } })}
              />
            ))}
          </Part>
        </>
      )}
      <Notified isGuest={me.is_guest} />
      {!me.is_guest && <Blocked />}
      <View style={styles.part}>
        <OnOff title="Show the numbers" detail="The rating of each song, and what each duel changes." value={hasNumbers} onChange={showNumbers} />
        <Row title="How it works" detail="Where the ratings and the records come from" after={next} onPress={() => router.push("/how-it-works")} />
        <Row title="Privacy" detail="What Choosy keeps, and for how long" after={next} onPress={() => void Linking.openURL(`${SITE}/privacy`)} />
        {CONTACT !== "" && <Row title="Write to us" detail={CONTACT} after={next} onPress={() => void Linking.openURL(`mailto:${CONTACT}`)} />}
      </View>
      <View style={styles.end}>
        <Button title="Sign out" kind="calm" onPress={leave} />
        {!me.is_guest && (
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings/delete")} style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
            <Words style={styles.danger}>Delete my account</Words>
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
      <Halves among={WHO} value={me.visibility} onChange={(visibility) => save.mutate({ visibility })} />
      <Words kind="small" quiet style={styles.said}>
        {SEEN[me.visibility]}
      </Words>
      {me.visibility !== "private" && (
        <View style={styles.suggested}>
          <OnOff title="Suggest me to other people" value={me.is_suggested} onChange={(is_suggested) => save.mutate({ is_suggested })} />
        </View>
      )}
    </>
  );
}

function Notified({ isGuest }: { isGuest: boolean }) {
  const { permission, ask: askNotices } = useNotices();
  const { friends, music } = useNoticeSwitches();
  if (!permission) return null;
  if (permission !== "yes") {
    return (
      <View style={styles.part}>
        <Row title="Notifications" detail={isGuest ? "Now and then, about your music" : "Your friends, and now and then your music"} state="Off" after={<View style={styles.state}><Words quiet>Off</Words>{next}</View>} onPress={() => void askNotices()} />
      </View>
    );
  }
  return (
    <Part title="Notifications">
      {!isGuest && <OnOff title="My friends" detail="Requests, answers, the same albums" value={friends} onChange={(on) => noticeSwitches.set({ friends: on })} />}
      <OnOff title="My music" detail="One every three days at most" value={music} onChange={(on) => noticeSwitches.set({ music: on })} />
    </Part>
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
    <Part title="Blocked">
      {people.map((person) => (
        <Row
          key={person.user_id}
          before={<Face person={person} size={44} />}
          title={person.username}
          after={
            <Pressable accessibilityRole="button" accessibilityLabel={`Unblock ${person.username}`} onPress={() => unblock.mutate(person.user_id)} style={styles.unblock}>
              <Words kind="strong">Unblock</Words>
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
