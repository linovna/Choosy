import { api, type GroupPage, type GroupProposed, type Member } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { leavingText, powersOver, proposedLine, roleText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/design/ask";
import { Button, LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Circle, Face } from "@/design/face";
import { Fade } from "@/design/fade";
import { Foot, FOOT } from "@/design/foot";
import type { GlassButton } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { say } from "@/design/message";
import { Missing } from "@/design/missing";
import { Part } from "@/design/part";
import { useInRoom, useRoom } from "@/design/room";
import { Cross } from "@/design/round";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { useInviteTo } from "@/groups/links";
import { useToPropose } from "@/groups/to-propose";
import { useRankIt } from "@/music/rank-it";
import { goBack } from "@/pages/go-home";
import { Over, OVER_HEAD } from "@/pages/over";
import { TopOf } from "@/ranking/header";

const GAP = 12;
const COVER = 62;
const failed = { onError: (error: Error) => say(error.message) };

/** A group: what its members rank together, and who they are. */
export default function Group() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const asked = useQuery(groupQuery(code));
  const group = asked.data;
  const buttons = useButtons(group);
  const join = useGroupMutation(() => api.joinGroup(code));
  const invite = useInviteTo(group);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  if (!group) return <Over><Missing of={[asked]} message={t("This group is gone. It ended, or the link is wrong.")} /></Over>;
  const { name, role, is_full: isFull } = group;
  return (
    <Over title={name} buttons={buttons} scrolled={scrolled} titleLeaves={100}>
      <Animated.ScrollView onScroll={onScroll} showsVerticalScrollIndicator={false} contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: FOOT + bottom }]}>
        <View style={styles.haze} pointerEvents="none">
          <Haze url={(group.rankings[0] ?? group.proposed[0])?.picture_med} />
          <Fade from={1} to={0.45} />
        </View>
        <TopOf title={name} by={plural(group.nb_people, "member")} sleeve={<Circle people={group.people} size={96} />}>
          <Words quiet>{group.is_open ? t("Open to everyone") : t("By invitation")}</Words>
        </TopOf>
        {role !== null && <Proposed group={group} />}
        {/* What is proposed says enough of what is to come. */}
        {(group.rankings.length > 0 || group.proposed.length === 0) && <Rankings group={group} />}
        <Members group={group} />
      </Animated.ScrollView>
      <Foot>
        {role === null ? (
          <Button title={isFull ? t("This group is full") : t("Join")} isOff={isFull} isBusy={join.isPending} onPress={() => join.mutate(undefined, failed)} />
        ) : (
          !isFull && <Button title={t("Invite")} onPress={invite} />
        )}
      </Foot>
    </Over>
  );
}

function useButtons(group: GroupPage | undefined): GlassButton[] {
  const router = useRouter();
  const leave = useGroupMutation(() => api.leaveGroup(group!.code));
  const end = useGroupMutation(() => api.endGroup(group!.code));
  if (!group?.role) return [];
  const { code, name, role, nb_people } = group;
  const isLast = nb_people === 1;
  const away = { ...failed, onSuccess: () => goBack(router) };
  const choices: Choice[] = [
    ...(role === "manager" ? [{ title: t("Edit"), symbol: "pencil", onPress: () => router.push({ pathname: "/group/[code]/edit", params: { code } }) } satisfies Choice] : []),
    // A guest left alone deletes nothing: they leave, and the group ends.
    ...(isLast && role === "manager"
      ? []
      : [
          {
            title: t("Leave"),
            symbol: "rectangle.portrait.and.arrow.right",
            isApart: role === "manager",
            isDangerous: true,
            onPress: () => ask({ title: t("Leave {name}?", { name }), detail: leavingText(group), yes: t("Leave") }, () => leave.mutate(undefined, away)),
          } satisfies Choice,
        ]),
    ...(role === "manager"
      ? [
          {
            title: t("Delete"),
            symbol: "trash",
            isApart: isLast,
            isDangerous: true,
            onPress: () => ask({ title: t("Delete {title}?", { title: name }), detail: t("The group ends for everyone. Each of you keeps your own rankings."), yes: t("Delete") }, () => end.mutate(undefined, away)),
          } satisfies Choice,
        ]
      : []),
  ];
  return [{ icon: "more", label: t("More"), choices }];
}

/** What someone proposed, and that I still have to rank, or that waits for a second person. */
function Proposed({ group }: { group: GroupPage }) {
  const router = useRouter();
  const { data: me } = useMe();
  const canPropose = useToPropose(group).length > 0 && me?.is_guest === false;
  if (group.proposed.length === 0 && !canPropose) return null;
  return (
    <Part title={t("Rank together")}>
      {group.proposed.map((music) => (
        <ToRank key={`${music.kind} ${music.deezer_id}`} group={group} music={music} myId={me?.user_id} />
      ))}
      {canPropose && (
        <Row
          before={
            <View style={styles.plus}>
              <Icon name="plus" />
            </View>
          }
          title={t("Propose an album")}
          onPress={() => router.push({ pathname: "/group/[code]/propose", params: { code: group.code } })}
        />
      )}
    </Part>
  );
}

function ToRank({ group, music, myId }: { group: GroupPage; music: GroupProposed; myId: number | undefined }) {
  const router = useRouter();
  const { kind, deezer_id: id, title, picture_med, is_ranked } = music;
  const { rank, isBusy } = useRankIt(music);
  const line = proposedLine(music, group, myId);
  return (
    <View style={styles.beside}>
      <View style={styles.grows}>
        <Row before={<Cover url={picture_med} size={COVER} corner={6} />} title={title} detail={line} onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code: group.code, kind, id } })} />
      </View>
      {!is_ranked && <LittleButton title={t("Rank")} label={t("Rank {title}", { title })} isBusy={isBusy} onPress={rank} />}
    </View>
  );
}

/** Everything that at least two of them rank. */
function Rankings({ group: { code, rankings } }: { group: GroupPage }) {
  const router = useRouter();
  const size = Math.floor((useRoom() - 2 * SIDE - GAP) / 2);
  return (
    <Part title={t("Rankings")}>
      {rankings.length === 0 ? (
        <Words quiet style={styles.none}>{t("Nothing in common yet. As soon as two members rank the same album or playlist, its ranking is here.")}</Words>
      ) : (
        <View style={styles.wall}>
          {rankings.map(({ kind, deezer_id: id, title, picture_big, picture_med, nb_people }) => (
            <Pressable
              key={`${kind} ${id}`}
              accessibilityRole="button"
              accessibilityLabel={t("{title}, by {name}", { title, name: plural(nb_people, "member") })}
              onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })}
              style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}
            >
              <Cover url={picture_big ?? picture_med} size={size} corner={6} />
              <Words kind="strong" numberOfLines={1} style={styles.title}>{title}</Words>
              <Words kind="small" quiet>{t("By {members}", { members: plural(nb_people, "member") })}</Words>
            </Pressable>
          ))}
        </View>
      )}
    </Part>
  );
}

function Members({ group }: { group: GroupPage }) {
  const router = useRouter();
  const { data: me } = useMe();
  const remove = useGroupMutation((userId: number) => api.removeMember(group.code, userId));
  const setManager = useGroupMutation((member: Member) => api.setManager(group.code, member.user_id, !member.is_manager));
  const hidden = group.nb_people - group.members.length;
  const takeBack = useGroupMutation((userId: number) => api.takeBackGroupInvite(group.code, userId));
  const out = ({ user_id, username }: Member) =>
    ask({ title: t("Remove {name}?", { name: username }), detail: t("Their duels no longer count, and the link won’t let them in again. They are not told."), yes: t("Remove") }, () => remove.mutate(user_id, failed));
  return (
    <Part title={t("Members")}>
      {group.members.map((member) => {
        const { user_id, username, code } = member;
        const isMe = user_id === me?.user_id;
        const { canName, canUnname, canRemove } = powersOver(group, member, isMe);
        // A guest has no page, and sees that of nobody.
        const hasPage = !member.is_guest && !isMe && me?.is_guest === false;
        const manage = () => setManager.mutate(member, failed);
        const choices: Choice[] = [
          ...(canName ? [{ title: t("Make manager"), detail: t("Can edit and delete the group"), symbol: "shield", onPress: manage } satisfies Choice] : []),
          ...(canUnname ? [{ title: isMe ? t("Stop managing") : t("No longer a manager"), symbol: "shield.slash", onPress: manage } satisfies Choice] : []),
          ...(canRemove ? [{ title: t("Remove"), symbol: "person.badge.minus", isDangerous: true, isApart: canName || canUnname, onPress: () => out(member) } satisfies Choice] : []),
        ];
        return (
          <Row
            key={user_id}
            before={<Face person={member} size={46} />}
            title={username}
            detail={roleText(member, isMe)}
            onPressIn={!hasPage ? undefined : () => ahead.person(member)}
            onPress={!hasPage ? undefined : () => router.push({ pathname: "/person/[code]", params: { code } })}
            aside={
              choices.length > 0 ? (
                <Menu label={t("Options for {name}", { name: username })} choices={choices}>
                  <View style={styles.more}>
                    <Icon name="more" size={22} color={colors.quiet} />
                  </View>
                </Menu>
              ) : undefined
            }
          />
        );
      })}
      {group.waiting.map((friend) => (
        <Row
          key={friend.user_id}
          before={<View style={styles.pale}><Face person={friend} size={46} /></View>}
          title={friend.username}
          detail={t("Invitation sent")}
          aside={<View style={styles.end}><Cross label={t("Take back the invitation of {name}", { name: friend.username })} onPress={() => takeBack.mutate(friend.user_id, failed)} /></View>}
        />
      ))}
      {hidden > 0 && <Words quiet style={styles.none}>{t("And {others}", { others: plural(hidden, group.role === null ? "private member" : "other") })}</Words>}
    </Part>
  );
}

const styles = StyleSheet.create({
  haze: { position: "absolute", top: -300, left: -300, right: -300, height: 780 },
  plus: { width: COVER, height: COVER, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255, 255, 255, 0.08)" },
  beside: { flexDirection: "row", alignItems: "center", paddingRight: SIDE },
  grows: { flex: 1, minWidth: 0 },
  pale: { opacity: 0.5 },
  // Under the dots of the others.
  end: { marginRight: -1 },
  wall: { flexDirection: "row", flexWrap: "wrap", gap: GAP, rowGap: 20, paddingHorizontal: SIDE },
  title: { paddingTop: 8 },
  pressed: { opacity: 0.6 },
  none: { paddingHorizontal: SIDE, paddingTop: 6 },
  // As large as a finger, without moving the dots from the edge.
  more: { width: 44, height: 44, marginRight: -10, alignItems: "center", justifyContent: "center" },
});
