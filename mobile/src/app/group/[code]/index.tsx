import { api, type GroupPage, type Member } from "@choosy/shared/api";
import { useGroupChange } from "@choosy/shared/changes";
import { plural } from "@choosy/shared/format";
import { useGroupPodiums } from "@choosy/shared/group-rankings";
import { leavingText, powersOver, proposedLine, roleText, waitingText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/design/ask";
import { Button } from "@/design/button";
import { Circle, Face } from "@/design/face";
import { Fade } from "@/design/fade";
import { Foot, FOOT } from "@/design/foot";
import type { GlassButton } from "@/design/glass";
import { Group as Lines, Line } from "@/design/group";
import { Halves } from "@/design/halves";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { say } from "@/design/message";
import { Missing } from "@/design/missing";
import { Part, Shelf } from "@/design/part";
import { useInRoom } from "@/design/room";
import { Cross } from "@/design/round";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { useInviteTo } from "@/groups/links";
import { PodiumCard, ToRankCard } from "@/groups/podium-card";
import { goBack } from "@/pages/go-home";
import { Over, OVER_HEAD } from "@/pages/over";
import { TopOf } from "@/ranking/header";
import { Plus } from "@/ranking/whose";

/** On the page: the others are one touch away. */
const ON_PAGE = 5;
type Side = "rankings" | "members";
const failed = { onError: (error: Error) => say(error.message) };

/** A group: what its members rank together on one side, who they are on the other. */
export default function Group() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const asked = useQuery(groupQuery(code));
  const group = asked.data;
  const buttons = useButtons(group);
  const join = useGroupMutation(() => api.joinGroup(code));
  const invite = useInviteTo(group);
  const [side, setSide] = useState<Side>("rankings");
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  if (!group) return <Over><Missing of={[asked]} message={t("This group is gone. It ended, or the link is wrong.")} /></Over>;
  const { name, role, is_full: isFull } = group;
  return (
    <Over title={name} buttons={buttons} scrolled={scrolled} titleLeaves={100}>
      <Animated.ScrollView onScroll={onScroll} showsVerticalScrollIndicator={false} contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: (role === null ? FOOT : 24) + bottom }]}>
        <View style={styles.haze} pointerEvents="none">
          <Haze url={(group.rankings[0] ?? group.proposed[0])?.picture_med} />
          <Fade from={1} to={0.45} />
        </View>
        <TopOf title={name} by={plural(group.nb_people, "member")} sleeve={<Circle people={group.people} size={96} />}>
          <Words quiet>{group.is_open ? t("Open to everyone") : t("By invitation")}</Words>
        </TopOf>
        <View style={styles.sides}>
          <Halves among={{ rankings: t("Rankings"), members: t("Members") }} value={side} onChange={setSide} />
        </View>
        {side === "members" ? (
          <Members group={group} onInvite={role === null || isFull ? undefined : invite} />
        ) : role !== null && group.rankings.length === 0 && group.proposed.length === 0 ? (
          <Start group={group} onInvite={isFull ? undefined : invite} />
        ) : (
          <>
            {role !== null && <ToRank group={group} />}
            {/* What is proposed says enough of what is to come. */}
            {(group.rankings.length > 0 || group.proposed.length === 0) && <Rankings group={group} />}
          </>
        )}
      </Animated.ScrollView>
      {role === null && (
        <Foot>
          <Button title={isFull ? t("This group is full") : t("Join")} isOff={isFull} isBusy={join.isPending} onPress={() => join.mutate(undefined, failed)} />
        </Foot>
      )}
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

const usePropose = (code: string) => {
  const router = useRouter();
  const { data: me } = useMe();
  // A guest ranks what the others propose.
  return me?.is_guest === false ? () => router.push({ pathname: "/group/[code]/propose", params: { code } }) : undefined;
};

/** A new group has nothing to show: only what makes it begin. */
function Start({ group: { code }, onInvite }: { group: GroupPage; onInvite: (() => void) | undefined }) {
  const propose = usePropose(code);
  return (
    <View style={styles.start}>
      <Lines hasIcons note={t("As soon as two members rank the same album or playlist, its ranking is here.")}>
        {propose && <Line icon="music" title={t("Propose an album")} onPress={propose} />}
        {onInvite && <Line icon="add" title={t("Invite a friend")} onPress={onInvite} />}
      </Lines>
    </View>
  );
}

/** What someone proposed, and that I still have to rank, or that waits for a second person. */
function ToRank({ group }: { group: GroupPage }) {
  const { data: me } = useMe();
  const { proposed } = group;
  const propose = usePropose(group.code);
  if (proposed.length === 0)
    return (
      propose && (
        <Part title={t("Rank together")}>
          <Lines hasIcons>
            <Line icon="plus" title={t("Propose an album")} detail={t("Everyone ranks it, then your podium shows.")} isDeed onPress={propose} />
          </Lines>
        </Part>
      )
    );
  return (
    <Part title={t("Rank together")} more={propose && { title: t("Propose"), label: t("Propose an album"), icon: "plus", onPress: propose }}>
      <Shelf gap={12}>
        {proposed.map((music) => (
          <ToRankCard key={`${music.kind} ${music.deezer_id}`} code={group.code} music={music} line={proposedLine(music, group, me?.user_id)} isAlone={proposed.length === 1} />
        ))}
      </Shelf>
    </Part>
  );
}

/** What at least two of them rank: the podium of the most shared ones, and the way to the others. */
function Rankings({ group: { code, rankings } }: { group: GroupPage }) {
  const router = useRouter();
  const podiumOf = useGroupPodiums(code);
  const more = rankings.length > ON_PAGE ? { title: t("See all {n}", { n: rankings.length }), onPress: () => router.push({ pathname: "/group/[code]/rankings", params: { code } }) } : undefined;
  return (
    <Part title={t("Rankings")} more={more}>
      {rankings.length === 0 ? (
        <Words quiet style={styles.none}>{t("Nothing in common yet. As soon as two members rank the same album or playlist, its ranking is here.")}</Words>
      ) : (
        <Shelf gap={12}>
          {rankings.slice(0, ON_PAGE).map((music) => (
            <PodiumCard key={`${music.kind} ${music.deezer_id}`} code={code} music={music} podium={podiumOf(music)} isAlone={rankings.length === 1} />
          ))}
        </Shelf>
      )}
    </Part>
  );
}

function Members({ group, onInvite }: { group: GroupPage; onInvite: (() => void) | undefined }) {
  const router = useRouter();
  const { data: me } = useMe();
  const change = useGroupChange(group.code);
  const hidden = group.nb_people - group.members.length;
  const out = ({ user_id, username }: Member) =>
    ask({ title: t("Remove {name}?", { name: username }), detail: t("Their duels no longer count, and the link won’t let them in again. They are not told."), yes: t("Remove") }, () => change({ remove: user_id }));
  return (
    <View style={styles.members}>
      {onInvite && <Row before={<Plus size={46} />} title={t("Invite a friend")} onPress={onInvite} />}
      {group.members.map((member) => {
        const { user_id, username, code } = member;
        const isMe = user_id === me?.user_id;
        const { canName, canUnname, canRemove } = powersOver(group, member, isMe);
        // A guest has no page, and sees that of nobody.
        const hasPage = !member.is_guest && !isMe && me?.is_guest === false;
        const manage = () => change({ member, isManager: !member.is_manager, isMe });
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
          detail={waitingText(friend)}
          aside={<View style={styles.end}><Cross label={t("Take back the invitation of {name}", { name: friend.username })} onPress={() => change({ takeBack: friend.user_id })} /></View>}
        />
      ))}
      {hidden > 0 && <Words quiet style={styles.none}>{t("And {others}", { others: plural(hidden, group.role === null ? "private member" : "other") })}</Words>}
    </View>
  );
}

const styles = StyleSheet.create({
  haze: { position: "absolute", top: -300, left: -300, right: -300, height: 780 },
  sides: { paddingTop: 22 },
  members: { paddingTop: 14 },
  start: { paddingTop: 26 },
  pale: { opacity: 0.5 },
  // Under the dots of the others.
  end: { marginRight: -1 },
  none: { paddingHorizontal: SIDE, paddingTop: 6 },
  // As large as a finger, without moving the dots from the edge.
  more: { width: 44, height: 44, marginRight: -10, alignItems: "center", justifyContent: "center" },
});
