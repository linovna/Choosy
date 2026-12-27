import type { Person } from "@choosy/shared/api";
import { playlistsQuery, tracksQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { AppleButton } from "@/account/apple-button";
import { NumbersQuestion } from "@/account/numbers";
import { ask } from "@/design/ask";
import { Badge } from "@/design/badge";
import { Bars } from "@/design/bars";
import { Button, LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Deed } from "@/design/deed";
import { Face, Faces } from "@/design/face";
import { Field } from "@/design/field";
import { Four } from "@/design/four";
import { Foot, FOOT } from "@/design/foot";
import { GlassButtons } from "@/design/glass";
import { Halves } from "@/design/halves";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Menu } from "@/design/menu";
import { say } from "@/design/message";
import { Pair } from "@/design/pair";
import { Part, Pill, Tile } from "@/design/part";
import { Bar, Ring } from "@/design/progress";
import { Cross, Round } from "@/design/round";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { Chips } from "@/design/chips";
import { Missing } from "@/design/missing";
import { LargeName } from "@/design/large-name";
import { Turning } from "@/design/late";
import { OnOff } from "@/design/on-off";
import { SIDE } from "@/design/theme";
import { offerUndo } from "@/design/undone";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { GroupRow } from "@/groups/group-row";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import { Perched } from "@/mascot/perched";
import { Entry } from "@/music/entry";
import { Over } from "@/pages/over";
import { ComparedSong } from "@/ranking/compared-song";
import { useVersions } from "@choosy/shared/versions";
import { FacesRow } from "@/ranking/whose";

const nothing = () => undefined;
const PEOPLE: Pick<Person, "user_id" | "avatar_url" | "avatar_design">[] = [1, 2, 3, 4, 5].map((user_id) => ({ user_id, avatar_url: null, avatar_design: null }));
const RECORDS = [undefined, "gold", "platinum", "diamond"] as const;

/** Every piece that screens are made of, to see them all after a change. */
const KINDS = ["All", "Albums", "Playlists", "Followed playlists"];

export default function Pieces() {
  const router = useRouter();
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const cover = playlists[0]?.picture_med ?? null;
  const [half, setHalf] = useState<"one" | "other">("one");
  const [kind, setKind] = useState(KINDS[0]!);
  const [isOn, setOn] = useState(true);
  const [text, setText] = useState("");
  const eyes = useRef<EyesHandle>(null);
  const room = useSharedValue(300);
  const versions = useVersions(playlists[0], playlists[0]);
  const { data: tracks = [] } = useQuery({ ...tracksQuery(playlists[0]?.playlist_id ?? 0), enabled: playlists.length > 0 });
  return (
    <Over title="Pieces" buttons={[{ icon: "send", label: "Send", onPress: nothing }, { icon: "more", label: "More", onPress: nothing }]}>
      <Haze url={cover} style={styles.haze} />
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
      <View style={styles.across}>
        <Pair people={[PEOPLE[0]!, PEOPLE[1]!]} size={72} />
      </View>
      <Part title="A part" more={{ title: "See all 14", onPress: nothing }}>
        <Row isTight before={<Face person={PEOPLE[0]!} size={42} />} title="A tight row" detail="In a long list" after={<LittleButton title="Accept" onPress={nothing} />} onPress={nothing} />
      </Part>
      <View style={styles.across}>
        <LittleButton title="Add" kind="calm" onPress={nothing} />
        <LittleButton title="Sent" kind="calm" isQuiet onPress={nothing} />
        <Round icon="cross" label="No" onPress={nothing} />
        <Round icon="check" label="Yes" kind="main" onPress={nothing} />
        <Cross label="Put away" onPress={() => offerUndo("Something just done", nothing)} />
      </View>
      <FacesRow versions={versions} shown="me" onShow={nothing} onInvite={nothing} />
      <FacesRow versions={[]} shown="me" onShow={nothing} onInvite={nothing} />
      <View style={styles.part}>{tracks[0] && <ComparedSong song={{ track: tracks[0].track, my_place: 1, their_place: 7 }} name="Sofia" />}</View>
      <Row before={<Cover url={cover} size={50} corner={4} />} title="A row" detail="With its detail" under={<Bar record="gold" done={0.4} width={128} />} aside={<Icon name="more" size={22} />} onPress={nothing} />
      <Part title="Names, and late news">
        <View style={{ paddingHorizontal: SIDE, gap: 8, minHeight: 170 }}>
          <LargeName name="Alice" />
          <LargeName name="Roaming Troubadour" />
          <Turning top={0} />
        </View>
      </Part>
      <Part title="A part" note="With a note">
        <Tile url={cover} onPress={nothing} style={styles.tile}>
          <Four music={playlists} size={114} isSpread />
          <Pill title="A pill" />
        </Tile>
      </Part>
      {playlists[0] && <Entry playlist={playlists[0]} />}
      <Halves among={{ one: "One half", other: "The other" }} value={half} onChange={setHalf} />
      <View style={styles.part}>
        <Seek value={text} onChange={setText} hint="What one looks for" label="Search" />
        <Chips among={KINDS} value={kind} onChange={setKind} />
        <Missing of={[{ data: undefined, error: new Error("Can't reach the server. Check your connection."), isFetching: false, refetch: () => undefined }]} />
        <OnOff title="On or off" value={isOn} onChange={setOn} />
        <Field label="Name" value={text} onChangeText={setText} error={text.length > 20 ? "Twenty letters at most" : undefined} />
      </View>
      <Deed icon="bin" title="Something to do, in a sheet" onPress={() => ask({ title: "Really?", detail: "The system asks.", yes: "Delete" }, () => say("Deleted"))} />
      <View style={styles.across}>
        <Eyes height={44} life="asked" />
        <Bars />
        <View>
          <Icon name="people" />
          <Badge count={2} />
        </View>
        <View>
          <Icon name="home" />
          <Badge count={1} />
        </View>
        <GlassButtons buttons={[{ icon: "plus", label: "Add", onPress: nothing }]} />
        <GlassButtons buttons={[{ icon: "deezer", label: "Listen", onPress: nothing }, { icon: "more", label: "More", onPress: nothing }]} />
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
      <GroupRow group={{ code: "", name: "Les colocs", is_open: true, music: null, people: PEOPLE.map((p) => ({ ...p, username: "Someone", code: "", record_skin: null })), nb_people: 12 }} />
      <Perched eyes={eyes} room={room} />
      <View style={styles.part}>
        <Field isAlone label="A field alone, whose label is only read aloud" placeholder="Alone" value={text} onChangeText={setText} />
        <AppleButton isBusy={false} onPress={nothing} />
        <Button title="Main" onPress={() => say("A message, which goes by itself")} />
        <Button title="A sheet" kind="calm" onPress={() => router.push("/workshop/sheet")} />
        <Button title="Busy" kind="calm" isBusy onPress={nothing} />
        <Button title="Vibrate: touch" kind="plain" onPress={feel.touch} />
        <Button title="Vibrate: choice" kind="plain" onPress={feel.choice} />
        <Button title="Vibrate: win" kind="plain" onPress={feel.win} />
      </View>
      <View style={styles.part}>
        <NumbersQuestion onAnswer={nothing} />
      </View>
      <View style={styles.foot}>
        <Foot>
          <Button title="Under the thumb" onPress={nothing} />
        </Foot>
      </View>
    </Over>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: 20, padding: 18 },
  foot: { height: FOOT + 40 },
  haze: { height: 120 },
  part: { paddingHorizontal: SIDE, paddingVertical: 14, gap: 12 },
  across: { flexDirection: "row", alignItems: "center", paddingHorizontal: SIDE, paddingVertical: 14, gap: 14 },
  order: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 10 },
});
