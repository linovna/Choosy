import type { GroupPage } from "@choosy/shared/api";
import { useGroupChange } from "@choosy/shared/changes";
import { waitingText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { useToPropose } from "@choosy/shared/to-propose";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { Part, Shelf } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Plus } from "@/ranking/whose";

const COVER = 150;
const FACE = 64;
/** The others are in the sheet that searches. */
const MOST = 8;

/** Who is in a group that has nothing to compare yet, those who are expected, and the way to bring one more. */
export function With({ group, onInvite }: { group: GroupPage; onInvite: (() => void) | undefined }) {
  return (
    <Part title={t("Who with?")}>
      <Shelf gap={8}>
        {group.members.map((member) => (
          <Someone key={member.user_id} name={member.username}>
            <Face person={member} size={FACE} />
          </Someone>
        ))}
        {group.waiting.map((friend) => (
          <Someone key={friend.user_id} name={friend.username} detail={waitingText(friend)}>
            <View style={styles.pale}><Face person={friend} size={FACE} /></View>
          </Someone>
        ))}
        {onInvite && (
          <Pressable accessibilityRole="button" accessibilityLabel={t("Invite a friend")} onPress={onInvite} style={({ pressed }) => pressed && styles.pale}>
            <Someone name={t("Invite")}>
              <Plus size={FACE} />
            </Someone>
          </Pressable>
        )}
      </Shelf>
    </Part>
  );
}

/** Nothing is proposed: the music that a group could begin with, one touch away. A guest ranks what the others propose. */
export function First({ group }: { group: GroupPage }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { found } = useToPropose(group, "");
  const change = useGroupChange(group.code);
  if (!me) return null;
  if (me.is_guest) return <Words quiet style={styles.text}>{t("As soon as two members rank the same album or playlist, its ranking is here.")}</Words>;
  return (
    <Part title={t("What do you rank first?")}>
      <Shelf gap={12}>
        {found.slice(0, MOST).map((music) => (
          <Pressable key={music.key} accessibilityRole="button" accessibilityLabel={t("Propose {title}", { title: music.title })} onPress={() => change({ propose: music, by: me })} style={({ pressed }) => [styles.one, pressed && styles.pale]}>
            <Cover url={music.picture_med} size={COVER} corner={6} />
            <Words kind="strong" numberOfLines={1} style={styles.name}>{music.title}</Words>
            <Words kind="small" quiet numberOfLines={1}>{music.artist}</Words>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/group/[code]/propose", params: { code: group.code } })} style={({ pressed }) => [styles.one, pressed && styles.pale]}>
          <View style={styles.other}>
            <Icon name="search" size={30} />
          </View>
          <Words kind="strong" numberOfLines={1} style={styles.name}>{t("Another album")}</Words>
        </Pressable>
      </Shelf>
    </Part>
  );
}

/** A face, and whose it is. */
function Someone({ name, detail, children }: { name: string; detail?: string; children: ReactNode }) {
  return (
    <View style={styles.someone}>
      {children}
      <Words kind="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.who}>{name}</Words>
      {detail && <Words kind="small" quiet numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.state}>{detail}</Words>}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { paddingTop: 26, paddingHorizontal: SIDE },
  one: { width: COVER },
  name: { paddingTop: 8 },
  other: { width: COVER, height: COVER, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  someone: { width: 76, alignItems: "center" },
  who: { paddingTop: 7 },
  state: { fontSize: 12, lineHeight: 15 },
  pale: { opacity: 0.5 },
});
