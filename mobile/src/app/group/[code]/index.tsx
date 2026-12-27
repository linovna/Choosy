import { api, type GroupMusic, type GroupPage, type Member } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { leavingText, powersOver, roleText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/design/ask";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { Fade } from "@/design/fade";
import { Foot, FOOT } from "@/design/foot";
import type { GlassButton } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { say } from "@/design/message";
import { Missing } from "@/design/missing";
import { Part, Pill, Tile } from "@/design/part";
import { useInRoom, useRoom } from "@/design/room";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { GroupPicture } from "@/groups/group-row";
import { inviteTo } from "@/groups/links";
import { goBack } from "@/pages/go-home";
import { Over, OVER_HEAD } from "@/pages/over";
import { COVER, TopOf } from "@/ranking/header";

const GAP = 12;
const failed = { onError: (error: Error) => say(error.message) };

/** A group: what its members rank together, and who they are. */
export default function Group() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const asked = useQuery(groupQuery(code));
  const group = asked.data;
  const buttons = useButtons(group);
  const join = useGroupMutation(async () => {
    await api.joinGroup(code);
    return api.group(code);
  });
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  if (!group) return <Over><Missing of={[asked]} message={t("This group is gone. It ended, or the link is wrong.")} /></Over>;
  const { music, name, role, is_full: isFull } = group;
  return (
    <Over title={name} buttons={buttons} scrolled={scrolled} titleLeaves={100}>
      <Animated.ScrollView onScroll={onScroll} showsVerticalScrollIndicator={false} contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: FOOT + bottom }]}>
        <View style={styles.haze} pointerEvents="none">
          <Haze url={(music ?? group.rankings[0])?.picture_med} />
          <Fade from={1} to={0.45} />
        </View>
        <TopOf title={name} by={plural(group.nb_people, "member")} sleeve={<GroupPicture music={music} size={music ? COVER : 96} />}>
          <Words quiet>{group.is_open ? t("Open to everyone") : t("By invitation")}</Words>
        </TopOf>
        {music ? <TheRanking code={code} music={music} /> : <Rankings group={group} />}
        <Members group={group} />
      </Animated.ScrollView>
      <Foot>
        {role === null ? (
          <Button title={isFull ? t("This group is full") : t("Join")} isOff={isFull} isBusy={join.isPending} onPress={() => join.mutate(undefined, failed)} />
        ) : (
          !isFull && <Button title={t("Invite with a link")} onPress={() => void inviteTo(group)} />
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

/** Of a group about one music. */
function TheRanking({ code, music }: { code: string; music: GroupMusic }) {
  const router = useRouter();
  const { kind, deezer_id: id, title } = music;
  return (
    <Tile url={music.picture_med} accessibilityLabel={t("The ranking of {title}", { title })} onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })} style={styles.tile}>
      <View style={styles.names}>
        <Words kind="strong" style={styles.large}>{title}</Words>
        {music.artist && <Words quiet>{music.artist}</Words>}
      </View>
      <Pill title={t("See the ranking")} />
    </Tile>
  );
}

/** Of a group about all music: everything that at least two of them rank. */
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
      {hidden > 0 && <Words quiet style={styles.none}>{t("And {others}", { others: plural(hidden, group.role === null ? "private member" : "other") })}</Words>}
    </Part>
  );
}

const styles = StyleSheet.create({
  haze: { position: "absolute", top: -300, left: -300, right: -300, height: 780 },
  tile: { gap: 18, padding: 22 },
  names: { gap: 2 },
  large: { fontSize: 22, lineHeight: 27 },
  wall: { flexDirection: "row", flexWrap: "wrap", gap: GAP, rowGap: 20, paddingHorizontal: SIDE },
  title: { paddingTop: 8 },
  pressed: { opacity: 0.6 },
  none: { paddingHorizontal: SIDE, paddingTop: 6 },
  // As large as a finger, without moving the dots from the edge.
  more: { width: 44, height: 44, marginRight: -10, alignItems: "center", justifyContent: "center" },
});
