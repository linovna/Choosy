import type { Person } from "@choosy/shared/api";
import { playlistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face, Faces } from "@/design/face";
import { GlassButtons } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Menu } from "@/design/menu";
import { say } from "@/design/message";
import { Bar, Ring } from "@/design/progress";
import { Row } from "@/design/row";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Over } from "@/pages/over";

const nothing = () => undefined;
const PEOPLE: Pick<Person, "user_id" | "avatar_url" | "avatar_design">[] = [1, 2, 3, 4, 5].map((user_id) => ({ user_id, avatar_url: null, avatar_design: null }));
const RECORDS = [undefined, "gold", "platinum", "diamond"] as const;

/** Every piece that screens are made of, to see them all after a change. */
export default function Pieces() {
  const router = useRouter();
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const cover = playlists[0]?.picture_med ?? null;
  return (
    <Over title="Pieces" buttons={[{ icon: "send", label: "Send", onPress: nothing }, { icon: "more", label: "More", onPress: nothing }]}>
      <View style={styles.part}>
        <Words kind="title">Title</Words>
        <Words kind="heading">Heading</Words>
        <Words kind="strong">Strong</Words>
        <Words>Body</Words>
        <Words kind="small" quiet>
          Small and quiet
        </Words>
      </View>
      <View style={styles.across}>
        {RECORDS.map((record, i) => (
          <Ring key={record ?? "none"} record={record} done={0.3 + i * 0.2} size={74}>
            <Cover url={cover} size={60} corner={30} />
          </Ring>
        ))}
      </View>
      <View style={styles.part}>
        {RECORDS.map((record, i) => (
          <Bar key={record ?? "none"} record={record} done={0.3 + i * 0.2} />
        ))}
      </View>
      <View style={styles.across}>
        {PEOPLE.map((person) => (
          <Face key={person.user_id} person={person} size={44} />
        ))}
        <Faces people={PEOPLE.slice(0, 3)} size={32} />
      </View>
      <Row before={<Cover url={cover} size={50} corner={4} />} title="A row" detail="With its detail" under={<Bar record="gold" done={0.4} width={128} />} after={<Icon name="more" size={22} />} onPress={nothing} />
      <View style={styles.across}>
        <GlassButtons buttons={[{ icon: "plus", label: "Add", onPress: nothing }]} />
        <Menu
          label="Order"
          choices={[
            { title: "Last played", symbol: "checkmark", onPress: () => say("Last played") },
            { title: "Title", onPress: () => say("Title") },
            { title: "Delete", symbol: "trash", isDangerous: true, onPress: () => say("Deleted") },
          ]}
        >
          <View style={styles.order}>
            <Words kind="strong">Order</Words>
            <Icon name="down" size={20} />
          </View>
        </Menu>
      </View>
      <View style={styles.part}>
        <Button title="Main" onPress={() => say("A message, which goes by itself")} />
        <Button title="A sheet" kind="calm" onPress={() => router.push("/workshop/sheet")} />
        <Button title="Busy" kind="calm" isBusy onPress={nothing} />
        <Button title="Vibrate: touch" kind="plain" onPress={feel.touch} />
        <Button title="Vibrate: choice" kind="plain" onPress={feel.choice} />
        <Button title="Vibrate: win" kind="plain" onPress={feel.win} />
      </View>
    </Over>
  );
}

const styles = StyleSheet.create({
  part: { paddingHorizontal: SIDE, paddingVertical: 14, gap: 12 },
  across: { flexDirection: "row", alignItems: "center", paddingHorizontal: SIDE, paddingVertical: 14, gap: 14 },
  order: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 10 },
});
