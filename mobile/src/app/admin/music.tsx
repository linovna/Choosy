import { compact, plural } from "@choosy/shared/format";
import { adminDeezerQuery, adminMusicQuery } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { StyleSheet } from "react-native";
import { Answer } from "@/admin/answer";
import { FigureLine } from "@/admin/figures";
import { AdminPage, Period, usePeriod } from "@/admin/page";
import { Shares } from "@/admin/shares";
import { Cover } from "@/design/cover";
import { Group } from "@/design/group";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** What is ranked, and what Choosy brings to Deezer. */
export default function Music() {
  const router = useRouter();
  const days = usePeriod();
  return (
    <AdminPage title="Music">
      <Period />
      <Answer query={adminMusicQuery(days)}>
        {(data) => (
          <>
            <Group>
              <FigureLine name="nb_albums" figure={data.nb_albums} />
              <FigureLine name="nb_playlists" figure={data.nb_playlists} />
              <FigureLine name="nb_finished" figure={data.nb_finished} />
            </Group>
            <Part title="Most ranked albums" note="Public only">
              {data.top.length === 0 && (
                <Words quiet style={styles.none}>
                  None in this period.
                </Words>
              )}
              {data.top.map(({ album_id, title, artist, cover_url, nb_new, nb_people }) => (
                <Row
                  key={album_id}
                  isTight
                  before={<Cover url={cover_url} size={46} corner={5} />}
                  title={title}
                  detail={`${artist} · ${plural(nb_people, "person", "people")}`}
                  after={<Words kind="strong">+{compact(nb_new)}</Words>}
                  onPress={() => router.push({ pathname: "/album/[id]", params: { id: album_id, title, artist, cover: cover_url ?? undefined } })}
                />
              ))}
            </Part>
          </>
        )}
      </Answer>
      <Answer query={adminDeezerQuery(days)}>
        {({ all, days: listened }) => {
          const sum = (kind: "album" | "playlist" | "track") => listened.reduce((total, day) => total + day[kind], 0);
          return (
            <Shares
              title="Opened on Deezer"
              note={`${compact(all.now ?? 0)}, ${compact(all.before ?? 0)} before`}
              shares={[
                { name: "Albums", value: sum("album") },
                { name: "Playlists", value: sum("playlist") },
                { name: "Songs", value: sum("track") },
              ]}
            />
          );
        }}
      </Answer>
    </AdminPage>
  );
}

const styles = StyleSheet.create({ none: { paddingHorizontal: SIDE } });
