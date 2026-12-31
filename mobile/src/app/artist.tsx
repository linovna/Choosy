import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { artistQuery, playlistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Missing } from "@/design/missing";
import { useInRoom } from "@/design/room";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Entry } from "@/music/entry";
import { Over, OVER_HEAD } from "@/pages/over";
import { AlbumFound } from "@/pages/search";

/** All the albums of an artist, the latest first: mine with how far they are, the others to rank. */
export default function Artist() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  const asked = useQuery(artistQuery(name));
  const { data: albums } = asked;
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = new Map(playlists?.filter((p) => p.kind === "album" && p.role === "owner").map((p) => [p.deezer_id, p]));
  return (
    <Over title={name} scrolled={scrolled}>
      <Animated.FlatList
        data={albums ?? []}
        keyExtractor={({ album_id }) => String(album_id)}
        renderItem={({ item }) => {
          const ranking = mine.get(item.album_id);
          return ranking ? <Entry playlist={ranking} /> : <AlbumFound album={item} by={item.release_date?.slice(0, 4) ?? ""} nbPeople={item.nb_people} />;
        }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        initialNumToRender={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}
        ListHeaderComponent={
          <View style={{ gap: 4, paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 12 }}>
            <Words kind="title">{name}</Words>
            {albums && albums.length > 0 && <Words quiet>{tn(albums.length, "{n} album", "{n} albums")}</Words>}
          </View>
        }
        ListEmptyComponent={albums ? <Words quiet style={{ paddingHorizontal: SIDE }}>{t("No album by that name on Deezer")}</Words> : <Missing of={[asked]} />}
      />
    </Over>
  );
}
