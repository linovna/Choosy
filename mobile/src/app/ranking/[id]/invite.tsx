import { api, type Person, type Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { friendRankingsQuery, friendsQuery, inviteLinkQuery, keep, membersQuery, useMe, usePlaylist, usePlaylistMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ask } from "@/design/ask";
import { Button, LittleButton } from "@/design/button";
import { Deed } from "@/design/deed";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { OnOff } from "@/design/on-off";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { AskToRank } from "@/invite/ask-friend";
import { sendInvite } from "@/invite/link";
import { useRankingStories } from "@/story/ranking";

/** Everything that brings someone to this ranking: a friend, who joins a playlist or ranks an album too, and a link for anyone else. */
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
          <Button title="Create an account" onPress={() => { router.back(); router.push("/account"); }} />
        </View>
        <MakeStory playlist={playlist} />
      </View>
    );
  }
  return <ToInvite id={id} me={me} />;
}

function ToInvite({ id, me }: { id: number; me: Person }) {
  const router = useRouter();
  const { data: playlist } = usePlaylist(id);
  const { data: friends } = useQuery(friendsQuery);
  const { data: members } = useQuery({ ...membersQuery(id), enabled: (playlist?.nb_members ?? 0) > 0 });
  const [befriends, setBefriends] = useState(true);
  const { permission, ask: askNotices } = useNotices();
  const [isSent, setSent] = useState(false);
  const { data: link, error } = useQuery({ ...inviteLinkQuery(id, befriends), retry: false });
  const add = usePlaylistMutation((userId: number) => api.addMember(id, userId), (client, all) => keep.members(client, id, all));
  const remove = usePlaylistMutation(
    (userId: number) => api.removeMember(id, userId),
    (client, _, userId) => keep.members(client, id, (members ?? []).filter((m) => m.user_id !== userId)),
  );
  const [hasAsked, setAsked] = useState(false);
  const isAlbum = playlist?.kind === "album";
  const { data: theirs } = useQuery({ ...friendRankingsQuery("album", playlist?.deezer_id ?? 0), enabled: isAlbum });
  if (!playlist) return null;
  const { title, kind, role } = playlist;
  // An album that friends rank too has a ranking of ours by itself: only a playlist is ranked together on purpose.
  const canShare = kind === "playlist" && role === "owner";
  const there = (members ?? []).filter((m) => m.user_id !== me.user_id);
  const answered = new Set(link?.answers.map((p) => p.user_id));
  const ranks = (friend: Person) => answered.has(friend.user_id) || (theirs ?? []).some((r) => r.user_id === friend.user_id);
  // Those who already rank it are last: there is only to look at theirs.
  const toAsk = isAlbum && link && theirs ? [...(friends?.friends ?? [])].sort((a, b) => Number(ranks(a)) - Number(ranks(b))) : [];
  const see = (friend: Person) => {
    router.back();
    if (answered.has(friend.user_id)) router.push({ pathname: "/reveal/[token]", params: { token: link!.token, person: friend.user_id } });
    else router.push({ pathname: "/ranking/[id]", params: { id, with: friend.user_id } });
  };
  const others = canShare ? (friends?.friends ?? []).filter((f) => !there.some((m) => m.user_id === f.user_id)) : [];
  const failed = { onError: (failure: Error) => say(failure.message) };
  const bring = (friend: Person) => add.mutate(friend.user_id, { ...failed, onSuccess: () => say(`${friend.username} ranks it with you`) });
  const takeOut = (member: Person) =>
    ask({ title: `Take ${member.username} out?`, detail: "Their duels stay in the ranking.", yes: "Take out" }, () => remove.mutate(member.user_id, { ...failed, onSuccess: () => say(`${member.username} no longer ranks it`) }));
  return (
    <View style={styles.sheet}>
      <Words kind="heading" style={styles.side}>
        Who else should rank it?
      </Words>
      {others.length > 0 && (
        <>
          <Words quiet style={styles.side}>
            Touch a friend, and they rank it with you. It stays one ranking, where each of you has one voice.
          </Words>
          {/* In a view of its own: the sheet of the system takes a scroll view among its first ones for its whole content. */}
          <View collapsable={false}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
              {others.map((friend) => (
                <Pressable key={friend.user_id} accessibilityRole="button" accessibilityLabel={`Rank it with ${friend.username}`} disabled={add.isPending} onPress={() => bring(friend)} style={({ pressed }) => [styles.face, pressed && styles.pressed]}>
                  <Face person={friend} size={52} />
                  <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
                    {friend.username}
                  </Words>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </>
      )}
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
        {error ? `${error.message}.` : `${others.length > 0 || toAsk.length > 0 ? "Or a link, for anyone" : "Send a link"}: they rank it without seeing yours, then you compare. No account needed.`}
      </Words>
      {!error && <OnOff title="Become friends too" value={befriends} onChange={setBefriends} />}
      <View style={styles.side}>
        {error ? (
          <Button title="Keep ranking" onPress={() => { router.back(); router.push({ pathname: "/duel/[id]", params: { id } }); }} />
        ) : (
          <Button title="Send the link" isBusy={!link} onPress={() => link && void sendInvite(link.token, playlist).then(setSent)} />
        )}
      </View>
      {(isSent || hasAsked) && permission === "unasked" && <Deed icon="bell" title="Tell me when they answer" onPress={() => void askNotices().then((agreed) => agreed && say("You will know at once. The rest is in the settings"))} />}
      {(link?.answers.length ?? 0) > 0 && (
        <Deed icon="people" title={`${plural(link!.answers.length, "person", "people")} answered`} onPress={() => { router.back(); router.push({ pathname: "/answers/[token]", params: { token: link!.token } }); }} />
      )}
      <MakeStory playlist={playlist} />
      {canShare && there.length > 0 && (
        <View>
          <Words kind="strong" style={[styles.side, styles.with]}>
            Who ranks {title}
          </Words>
          {there.map((member) => (
            <View key={member.user_id} style={styles.member}>
              <Face person={member} size={40} />
              <Words numberOfLines={1} style={styles.grows}>
                {member.username}
              </Words>
              <Words kind="small" quiet>
                {plural(member.nb_comparisons, "duel")}
              </Words>
              <Pressable accessibilityRole="button" accessibilityLabel={`Take ${member.username} out`} onPress={() => takeOut(member)} style={styles.out}>
                <Icon name="cross" size={20} color={colors.quiet} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Something to show to everyone rather than to someone. */
function MakeStory({ playlist }: { playlist: Playlist }) {
  const router = useRouter();
  const show = useRankingStories(playlist);
  return show && <Deed icon="story" title="Make a story" onPress={() => { router.back(); show(); }} />;
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 34, paddingBottom: 6, gap: 16 },
  side: { paddingHorizontal: SIDE },
  faces: { gap: 3, paddingHorizontal: 12 },
  face: { width: 68, alignItems: "center", gap: 8 },
  friend: { width: 92, alignItems: "center", gap: 8 },
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
  pressed: { opacity: 0.6 },
  grows: { flex: 1, minWidth: 0 },
  with: { paddingBottom: 4 },
  member: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, paddingLeft: SIDE, paddingRight: 8 },
  out: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
