import { api, type Person, type Playlist } from "@choosy/shared/api";
import { chosenNames } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { friendRankingsQuery, groupsQuery, inviteLinkQuery, useAsks, useAsksMutation, useMe, usePlaylist } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Deed } from "@/design/deed";
import { say } from "@/design/message";
import { SIDE } from "@/design/theme";
import { Way, Ways } from "@/design/ways";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { MakeGroup } from "@/groups/make";
import { ProposeTo } from "@/groups/propose-to";
import { AnswersLine } from "@/invite/answers-line";
import { SendLink } from "@/invite/send-link";
import { goBack } from "@/pages/go-home";
import { ChooseFriends, useChoice } from "@/people/choose";
import { useRankingStories } from "@/story/ranking";

/** Everything that brings someone to this ranking: friends, who are asked to rank it too, a link for anyone else, and a group. */
export default function Invite() {
  const id = Number(useLocalSearchParams<"/ranking/[id]">().id);
  const { data: me } = useMe();
  const { data: playlist } = usePlaylist(id);
  if (!me || !playlist) return null;
  return me.is_guest ? <AsGuest playlist={playlist} /> : <ToInvite playlist={playlist} />;
}

function AsGuest({ playlist }: { playlist: Playlist }) {
  const router = useRouter();
  const showStories = useRankingStories(playlist);
  return (
    <View style={styles.sheet}>
      <Words kind="heading" style={styles.side}>{t("Rank it with a friend")}</Words>
      <Words quiet style={styles.side}>{t("They rank the same songs, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.")}</Words>
      <View style={styles.side}>
        <Button title={t("Create an account")} onPress={() => { goBack(router); router.push("/account"); }} />
      </View>
      {showStories && <Deed icon="story" title={t("Make a story")} onPress={() => { goBack(router); showStories(); }} />}
    </View>
  );
}

function ToInvite({ playlist }: { playlist: Playlist }) {
  const choice = useChoice();
  const [step, setStep] = useState<"friends" | "link" | "propose" | "group" | "with">("friends");
  const { data: groups } = useQuery(groupsQuery);
  const back = () => setStep("friends");
  if (step === "link") return <SendLink playlist={playlist} onBack={back} />;
  if (step === "propose") return <ProposeTo playlist={playlist} onNew={() => setStep("group")} onBack={back} />;
  if (step === "group") return <MakeGroup about={playlist} onBack={groups?.length ? () => setStep("propose") : back} />;
  if (step === "with") return <MakeGroup about={playlist} people={choice.chosen} onBack={back} />;
  // Without a group yet, there is none to choose.
  return <ToAsk playlist={playlist} choice={choice} onLink={() => setStep("link")} onGroup={() => setStep(groups?.length ? "propose" : "group")} onWith={() => setStep("with")} />;
}

interface ToAskProps {
  playlist: Playlist;
  choice: ReturnType<typeof useChoice>;
  onLink: () => void;
  onGroup: () => void;
  /** A group with those who are chosen. */
  onWith: () => void;
}

function ToAsk({ playlist, choice, onLink, onGroup, onWith }: ToAskProps) {
  const router = useRouter();
  const { playlist_id: id, kind, deezer_id } = playlist;
  const { data: link, error } = useQuery({ ...inviteLinkQuery(id, true), retry: false });
  const { data: theirs } = useQuery(friendRankingsQuery(kind, deezer_id));
  const showStories = useRankingStories(playlist);
  const asks = useAsks();
  const ask = useAsksMutation(async (friends: Person[]) => {
    // One after the other: each answers with the whole list.
    let all = await api.askToRank(id, friends[0]!.user_id);
    for (const friend of friends.slice(1)) all = await api.askToRank(id, friend.user_id);
    return all;
  });
  const takeBack = useAsksMutation((friend: Person) => api.takeBackAsk(id, friend.user_id));
  const [hasAsked, setAsked] = useState(false);
  const { permission, ask: askNotices } = useNotices();
  const { friends, chosen, clear } = choice;
  if (!friends || !asks || (!link && !error) || !theirs) return null;

  const answered = new Set(link?.answers.map((p) => p.user_id));
  const ranks = ({ user_id }: Person) => answered.has(user_id) || theirs.some((r) => r.user_id === user_id);
  const wasAsked = ({ user_id }: Person) => asks.sent.some((a) => a.playlist_id === id && a.user_id === user_id);
  const toAsk = chosen.filter((friend) => !ranks(friend) && !wasAsked(friend));
  const failed = { onError: ({ message }: Error) => say(message) };
  const see = (friend: Person) => {
    goBack(router);
    if (link && answered.has(friend.user_id)) router.push({ pathname: "/reveal/[token]", params: { token: link.token, person: friend.user_id } });
    else router.push({ pathname: "/ranking/[id]", params: { id, with: friend.user_id } });
  };
  const askThem = () => ask.mutate(toAsk, { ...failed, onSuccess: () => { setAsked(true); clear(); } });
  const [one, ...others] = chosen;

  return (
    <ChooseFriends
      title={t("Who else should rank it?")}
      choice={choice}
      stateOf={(friend) => (ranks(friend) ? t("Ranked it") : wasAsked(friend) ? t("Asked") : undefined)}
      above={
        <>
          {link && link.answers.length > 0 && <AnswersLine {...link} />}
          {/* Nothing is ranked yet: what the server says of it. */}
          {error && <Words quiet style={styles.side}>{`${error.message}.`}</Words>}
        </>
      }
    >
      <View style={styles.foot}>
        {!one ? (
          <Ways>
            <Way icon="link" title={t("Link // a way to share")} isOff={!!error} onPress={onLink} />
            <Way icon="people" title={t("Group // a way to share")} onPress={onGroup} />
            {showStories && <Way icon="story" title={t("Story // a way to share")} onPress={() => { goBack(router); showStories(); }} />}
          </Ways>
        ) : others.length > 0 ? (
          <View style={styles.both}>
            <View style={styles.half}>
              <Button title={t("As a group")} kind={toAsk.length > 0 ? "calm" : "main"} onPress={onWith} />
            </View>
            {toAsk.length > 0 && (
              <View style={styles.half}>
                <Button title={toAsk.length < chosen.length ? `${t("Ask")} (${toAsk.length})` : t("Ask")} isOff={!!error} isBusy={ask.isPending} onPress={askThem} />
              </View>
            )}
          </View>
        ) : ranks(one) ? (
          <Button title={t("See their ranking")} onPress={() => see(one)} />
        ) : wasAsked(one) ? (
          <Button title={t("Take back what you asked")} kind="calm" isBusy={takeBack.isPending} onPress={() => takeBack.mutate(one, { ...failed, onSuccess: clear })} />
        ) : (
          <Button title={t("Ask {names}", { names: chosenNames(chosen) })} isOff={!!error} isBusy={ask.isPending} onPress={askThem} />
        )}
      </View>
      {hasAsked && permission === "unasked" && <Deed icon="bell" title={t("Tell me when they answer")} onPress={() => void askNotices().then((agreed) => agreed && say(t("You will know at once. The rest is in the settings")))} />}
    </ChooseFriends>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 34, paddingBottom: 6, gap: 16 },
  side: { paddingHorizontal: SIDE },
  // As high as the ways, whatever is in it: the faces do not move once one is chosen.
  foot: { minHeight: 92, justifyContent: "center" },
  both: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
});
