import type { Person, Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { friendRankingsQuery, friendsQuery, inviteLinkQuery, useMe, usePlaylist } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, LittleButton } from "@/design/button";
import { Deed } from "@/design/deed";
import { Face } from "@/design/face";
import { say } from "@/design/message";
import { OnOff } from "@/design/on-off";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { AskToRank } from "@/invite/ask-friend";
import { sendInvite } from "@/invite/link";
import { goBack } from "@/pages/go-home";
import { useRankingStories } from "@/story/ranking";

/** Everything that brings someone to this ranking: a friend, who is asked to rank it too, and a link for anyone else. */
export default function Invite() {
  const id = Number(useLocalSearchParams<"/ranking/[id]">().id);
  const router = useRouter();
  const { data: me } = useMe();
  const { data: playlist } = usePlaylist(id);
  if (!me || !playlist) return null;
  if (me.is_guest) {
    return (
      <View style={styles.sheet}>
        <Words kind="heading" style={styles.side}>Rank it with a friend</Words>
        <Words quiet style={styles.side}>They rank the same songs, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.</Words>
        <View style={styles.side}>
          <Button title="Create an account" onPress={() => { goBack(router); router.push("/account"); }} />
        </View>
        <MakeStory playlist={playlist} />
      </View>
    );
  }
  return <ToInvite id={id} />;
}

function ToInvite({ id }: { id: number }) {
  const router = useRouter();
  const { data: playlist } = usePlaylist(id);
  const { data: friends } = useQuery(friendsQuery);
  const [befriends, setBefriends] = useState(true);
  const { permission, ask: askNotices } = useNotices();
  const [isSent, setSent] = useState(false);
  const { data: link, error } = useQuery({ ...inviteLinkQuery(id, befriends), retry: false });
  const [hasAsked, setAsked] = useState(false);
  const { data: theirs } = useQuery({ ...friendRankingsQuery(playlist?.kind ?? "album", playlist?.deezer_id ?? 0), enabled: playlist !== undefined });
  if (!playlist) return null;
  const { title } = playlist;
  const answered = new Set(link?.answers.map((p) => p.user_id));
  const ranks = (friend: Person) => answered.has(friend.user_id) || (theirs ?? []).some((r) => r.user_id === friend.user_id);
  // Those who already rank it are last: there is only to look at theirs.
  const toAsk = link && theirs ? [...(friends?.friends ?? [])].sort((a, b) => Number(ranks(a)) - Number(ranks(b))) : [];
  const see = (friend: Person) => {
    goBack(router);
    if (answered.has(friend.user_id)) router.push({ pathname: "/reveal/[token]", params: { token: link!.token, person: friend.user_id } });
    else router.push({ pathname: "/ranking/[id]", params: { id, with: friend.user_id } });
  };
  return (
    <View style={styles.sheet}>
      <Words kind="heading" style={styles.side}>
        Who else should rank it?
      </Words>
      {toAsk.length > 0 && (
        <>
          <Words quiet style={styles.side}>
            Ask a friend: once they ranked it too, you both see how much you agree.
          </Words>
          <View collapsable={false}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
              {toAsk.map((friend) => (
                <View key={friend.user_id} style={styles.friend}>
                  <Face person={friend} size={52} />
                  <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
                    {friend.username}
                  </Words>
                  {ranks(friend) ? (
                    <LittleButton title="See" label={`See how ${friend.username} ranks it`} kind="calm" onPress={() => see(friend)} />
                  ) : (
                    <AskToRank friend={friend} id={id} title={title} onAsked={() => setAsked(true)} />
                  )}
                </View>
              ))}
            </ScrollView>
          </View>
        </>
      )}
      <Words quiet style={styles.side}>
        {error ? `${error.message}.` : `${toAsk.length > 0 ? "Or a link, for anyone" : "Send a link"}: they rank it without seeing yours, then you compare. No account needed.`}
      </Words>
      {!error && <OnOff title="Become friends too" value={befriends} onChange={setBefriends} />}
      <View style={styles.side}>
        {error ? (
          <Button title="Keep ranking" onPress={() => { goBack(router); router.push({ pathname: "/duel/[id]", params: { id } }); }} />
        ) : (
          <Button title="Send the link" isBusy={!link} onPress={() => link && void sendInvite(link.token, playlist).then(setSent)} />
        )}
      </View>
      {(isSent || hasAsked) && permission === "unasked" && <Deed icon="bell" title="Tell me when they answer" onPress={() => void askNotices().then((agreed) => agreed && say("You will know at once. The rest is in the settings"))} />}
      {(link?.answers.length ?? 0) > 0 && (
        <Deed icon="people" title={`${plural(link!.answers.length, "person", "people")} answered`} onPress={() => { goBack(router); router.push({ pathname: "/answers/[token]", params: { token: link!.token } }); }} />
      )}
      <Deed icon="people" title="Rank it as a group" onPress={() => { goBack(router); router.push({ pathname: "/group/new", params: { playlist: id } }); }} />
      <MakeStory playlist={playlist} />
    </View>
  );
}

/** Something to show to everyone rather than to someone. */
function MakeStory({ playlist }: { playlist: Playlist }) {
  const router = useRouter();
  const show = useRankingStories(playlist);
  return show && <Deed icon="story" title="Make a story" onPress={() => { goBack(router); show(); }} />;
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 34, paddingBottom: 6, gap: 16 },
  side: { paddingHorizontal: SIDE },
  faces: { gap: 3, paddingHorizontal: 12 },
  friend: { width: 92, alignItems: "center", gap: 8 },
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
});
