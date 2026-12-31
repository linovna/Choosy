import { namesOf, percent, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { inviteGroupQuery, inviteNewsQuery, inviteQuery, useMe } from "@choosy/shared/queries";
import { groupStory } from "@choosy/shared/story";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Missing } from "@/design/missing";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { linkTo, sendInvite } from "@/invite/link";
import { Over } from "@/pages/over";
import { FaceTo } from "@/people/face-to";
import { useShowStory } from "@/story/show";

/** Everyone who answered a link: who agrees with me, and what divides us. */
export default function Answers() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const client = useQueryClient();
  const show = useShowStory();
  const { data: me } = useMe();
  const about = useQuery(inviteQuery(token));
  const answers = useQuery(inviteGroupQuery(token));
  const { data: invite } = about;
  const { data: group, dataUpdatedAt } = answers;
  // Seen: the server no longer tells of them.
  useEffect(() => {
    if (dataUpdatedAt) void client.invalidateQueries({ queryKey: inviteNewsQuery.queryKey });
  }, [client, dataUpdatedAt]);

  if (!invite || !group) return <Over><Missing of={[about, answers]} /></Over>;
  const { people, favourite, divides } = group;
  // With me, the first of the list says it already.
  const closest = group.closest?.people.some((p) => p.user_id === me?.user_id) ? null : group.closest;
  const facts = [
    closest && [t("The closest two"), `${namesOf(closest.people.map((p) => p.username))}, ${percent(closest.compatibility)}`],
    favourite && [t("Your favourite together"), favourite.title],
    divides && [t("What divides you"), divides.title],
  ].filter((fact) => fact !== null);
  const { title, picture_big, picture_med } = invite;
  const tell = () => show([groupStory({ title, cover: picture_big ?? picture_med, people, divides: divides?.title ?? null })], linkTo(group.token));
  return (
    <Over title={title} buttons={people.length > 0 ? [{ icon: "send", label: t("Make a story"), onPress: tell }] : []}>
      <View style={styles.about}>
        <Cover url={picture_med} size={72} corner={5} />
        <Words quiet style={styles.grows}>
          {people.length > 0 ? tn(people.length + 1, "{n} person ranked it, you included", "{n} people ranked it, you included") : t("Nobody answered yet")}
        </Words>
      </View>
      {people.length > 0 && (
        <Part title={t("The closest to you first")}>
          {people.map((person) => (
            <Row
              key={person.user_id}
              before={<FaceTo person={person} size={48} />}
              title={person.username}
              detail={person.is_sender ? t("Sent the link") : undefined}
              after={<Words kind="heading">{percent(person.compatibility)}</Words>}
              state={t("{share} the same", { share: percent(person.compatibility) })}
              onPress={() => router.push({ pathname: "/reveal/[token]", params: { token, person: person.user_id } })}
            />
          ))}
        </Part>
      )}
      {facts.length > 0 && (
        <View style={styles.facts}>
          {facts.map(([title, what]) => (
            <View key={title}>
              <Words kind="small" quiet>
                {title}
              </Words>
              <Words kind="strong">{what}</Words>
            </View>
          ))}
        </View>
      )}
      <View style={styles.more}>
        <Button title={t("Ask more friends")} onPress={() => sendInvite(group.token, invite)} />
      </View>
    </Over>
  );
}

const styles = StyleSheet.create({
  message: { padding: SIDE, textAlign: "center" },
  about: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: SIDE },
  grows: { flex: 1 },
  facts: { gap: 16, margin: SIDE, padding: 20, borderRadius: 26, backgroundColor: colors.card },
  more: { paddingHorizontal: SIDE, paddingTop: 12 },
});
