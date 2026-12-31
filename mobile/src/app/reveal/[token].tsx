import { api } from "@choosy/shared/api";
import { verdict } from "@choosy/shared/compatibility";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { compatibilityStory } from "@choosy/shared/story";
import { asksQuery, friendActivityQuery, inviteComparisonQuery, inviteNewsQuery, inviteQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { Button } from "@/design/button";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { Pair } from "@/design/pair";
import { soft, TITLE_FONT } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { useSound } from "@/device/player";
import { Stage } from "@/duel/stage";
import { pendingInvite } from "@/invite/pending";
import { goBack, goHome } from "@/pages/go-home";
import { ComparedSong } from "@/ranking/compared-song";
import { useShowStory } from "@/story/show";
import { linkTo } from "@/invite/link";

/** In ms: the two faces alone, then the figure climbs. */
const SUSPENSE = 1000;
const STEP = 34;

/** How much we agree on this music: the figure first, then the songs that say why. `person`: someone who answered, instead of the sender. */
export default function Reveal() {
  const params = useLocalSearchParams<{ token: string; person?: string }>();
  const { token } = params;
  const person = params.person ? Number(params.person) : undefined;
  const router = useRouter();
  const show = useShowStory();
  const client = useQueryClient();
  const mine = useMe();
  const about = useQuery(inviteQuery(token));
  const asked = useQuery(inviteComparisonQuery(token, person));
  const [me, invite, comparison] = [mine.data, about.data, asked.data];
  const { data: playlists } = useQuery(playlistsQuery);
  const compatibility = comparison?.compatibility;
  const score = compatibility ? Math.floor(compatibility.score * 100) : undefined;
  const [isTold, setTold] = useState(false);
  useSound();

  // Asking for it is seeing it: the server no longer tells of it, and their ranking may be looked at.
  const isSeen = compatibility != null;
  const myId = comparison?.playlist_id;
  useEffect(() => {
    if (!isSeen) return;
    if (myId) pendingInvite.forget(myId);
    void client.invalidateQueries({ queryKey: inviteNewsQuery.queryKey });
    void client.invalidateQueries({ queryKey: asksQuery.queryKey });
    void client.invalidateQueries({ queryKey: ["together"] });
  }, [isSeen, myId, client]);

  const befriend = useMutation({
    mutationFn: () => api.acceptInviteFriend(token),
    onSuccess: () => {
      say(t("You and {name} are friends", { name: comparison?.person.username ?? "" }));
      for (const key of ["invites", "friends", "profile", "suggestions", "similar-people", "friend-rankings", friendActivityQuery.queryKey[0]]) void client.invalidateQueries({ queryKey: [key] });
    },
    onError: (failure) => say(failure.message),
  });

  if (!comparison || !invite || !me || !compatibility || score === undefined) {
    return (
      <Stage actions={<Button title={t("Done")} kind="plain" onPress={() => goHome(router)} />}>
        {comparison && !compatibility ? <Words style={styles.center}>{t("It is too early to compare: a few more duels are needed.")}</Words> : <Missing of={[asked, about, mine]} />}
      </Stage>
    );
  }
  const { person: other, relation, is_brief } = comparison;
  const { both_love, disagreements } = compatibility;
  const canBefriend = invite.befriends && person === undefined && !comparison.is_sender && relation !== "friends" && !me.is_guest;
  // Theirs may be hidden: the ranking opens next to mine only for friends, who see it anyway.
  const see = () => {
    goHome(router);
    if (myId) router.push({ pathname: "/ranking/[id]", params: relation === "friends" ? { id: myId, with: other.user_id } : { id: myId } });
  };
  const done = () => goBack(router);
  const others = !is_brief && comparison.nb_people > 2;
  // The link of the image is the one that brought us here, without the friendship that it may offer.
  const tell = () => show([compatibilityStory({ me, person: other, score: compatibility.score, title: invite.title, cover: invite.picture_big ?? invite.picture_med, disagreement: disagreements[0] })], myId ?? linkTo(token));
  const isMineKnown = playlists?.some((p) => p.playlist_id === myId);
  return (
    <Stage
      cover={invite.picture_med}
      button={isTold ? { icon: "send", label: t("Make a story"), onPress: tell } : undefined}
      actions={
        <>
          {is_brief ? (
            <Button title={t("See everything")} onPress={() => router.push("/account")} />
          ) : canBefriend ? (
            <Button title={t("Be friends with {name}", { name: other.username })} isBusy={befriend.isPending} onPress={() => befriend.mutate()} />
          ) : (
            isMineKnown && <Button title={relation === "friends" ? t("Compare our rankings") : t("See my ranking")} onPress={see} />
          )}
          {others && <Button title={t("See all {n}", { n: comparison.nb_people })} kind="calm" onPress={() => router.push({ pathname: "/answers/[token]", params: { token } })} />}
          <Button title={is_brief ? t("Not now") : t("Done")} kind="plain" onPress={done} />
        </>
      }
    >
      <Pair
        people={[other, me]}
        size={104}
        opens={me.is_guest || other.is_guest ? undefined : { label: t("See the page of {name}", { name: other.username }), onPress: () => router.push({ pathname: "/person/[code]", params: { code: other.code } }) }}
      />
      <View style={styles.score}>
        <Score to={score} onThere={() => setTold(true)} />
        <Words style={styles.center}>{t("the same, on {title}", { title: invite.title })}</Words>
      </View>
      {isTold && (
        <Animated.View entering={FadeInDown.duration(420).easing(soft)} style={styles.after}>
          <Words kind="heading" style={styles.center}>
            {verdict(compatibility.score)}
          </Words>
          {both_love[0] && <Told title={t("You both love")}><ComparedSong song={both_love[0]} name={other.username} /></Told>}
          {disagreements[0] && <Told title={t("You disagree on")}><ComparedSong song={disagreements[0]} name={other.username} /></Told>}
          {is_brief && (
            <Words kind="small" quiet style={styles.center}>
              {comparison.nb_people > 2
                ? tn(comparison.nb_people, "{n} person ranked it. A free account shows every song, and keeps your ranking.", "{n} people ranked it. A free account shows every song, and keeps your ranking.")
                : t("A free account shows every song, and keeps your ranking.")}
            </Words>
          )}
        </Animated.View>
      )}
    </Stage>
  );
}

function Told({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Words kind="small" quiet>
        {title}
      </Words>
      {children}
    </View>
  );
}

/** It climbs quickly, then more and more slowly: one hopes until the end. */
function Score({ to, onThere }: { to: number; onThere: () => void }) {
  const isStill = useReducedMotion();
  const [shown, setShown] = useState<number>();
  useEffect(() => {
    let at = 0;
    let timer: ReturnType<typeof setTimeout>;
    const end = () => {
      feel.win();
      AccessibilityInfo.announceForAccessibility(t("{n}% the same", { n: to }));
      onThere();
    };
    const climb = () => {
      at = isStill ? to : Math.min(to, at + Math.max(1, Math.round((to - at) / 9)));
      setShown(at);
      if (at < to) timer = setTimeout(climb, STEP);
      else end();
    };
    timer = setTimeout(climb, isStill ? 0 : SUSPENSE);
    return () => clearTimeout(timer);
    // Once for a figure, whatever is drawn again around it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return (
    <Words maxFontSizeMultiplier={1} accessibilityLabel={t("{n}%", { n: to })} style={styles.figure}>
      {shown === undefined ? "?" : t("{n}%", { n: shown })}
    </Words>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  score: { alignItems: "center", paddingTop: 18 },
  figure: { fontFamily: TITLE_FONT, fontSize: 96, lineHeight: 104, letterSpacing: -3, fontVariant: ["tabular-nums"] },
  after: { alignSelf: "stretch", gap: 16, paddingTop: 14 },
});
