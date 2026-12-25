import type { Person, Playlist } from "@choosy/shared/api";
import { coverUrl } from "@choosy/shared/cover-size";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { plural } from "@choosy/shared/format";
import { searched } from "@choosy/shared/music-list";
import { albumSearchQuery, deezerSearchQuery, peopleSearchQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { memo, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRoom } from "@/design/room";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { GlassButtons } from "@/design/glass";
import { Held } from "@/design/held";
import { Icon } from "@/design/icon";
import type { Choice } from "@/design/menu";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { remember, useRecent, type Recent } from "@/device/recent";
import { useAdd } from "@/music/bring";
import { Entry, useEntryChoices } from "@/music/entry";
import { Page } from "@/pages/page";
import { FromLink, isLink } from "@/pages/from-link";
import { listenOnDeezer } from "@/ranking/choices";
import { Badge } from "@/records/badge";

/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful there. */
const DEEZER_FROM = 2;
/** Of my own music, and of the people: the albums are what most come for. */
const FEW = 3;

type Found = Extract<Recent, { album: unknown }>["album"];

/** Guests look for nobody, and nobody finds them. */
const useHint = () => (useMe().data?.is_guest ? "Album, artist" : "Album, artist, person");

/** One field for everything, and what others rank. */
export function Search() {
  /** What is typed; null when the wall shows. */
  const [typed, setTyped] = useState<string | null>(null);
  const hint = useHint();
  return (
    <Page
      title="Search"
      head={
        typed === null ? undefined : (
          <View style={styles.search}>
            <Seek value={typed} onChange={setTyped} hint={hint} label="Search, or paste a link of Deezer" opensKeyboard style={styles.seek} />
            <GlassButtons buttons={[{ icon: "cross", label: "Close the search", onPress: () => setTyped(null) }]} />
          </View>
        )
      }
    >
      {(list) =>
        typed === null ? (
          <Wall list={list} onSearch={() => setTyped("")} />
        ) : (
          <Animated.ScrollView {...list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
            {!typed.trim() ? <Before /> : isLink(typed) ? <FromLink key={typed.trim()} link={typed.trim()} /> : <Results text={typed.trim()} />}
          </Animated.ScrollView>
        )
      }
    </Page>
  );
}

function useOpenAlbum() {
  const router = useRouter();
  return ({ album_id, title, artist, picture_med, picture_big }: Found) => {
    remember({ album: { album_id, title, artist, picture_med, picture_big } });
    router.push({ pathname: "/album/[id]", params: { id: album_id, title, artist, cover: picture_big ?? picture_med ?? undefined } });
  };
}

/** Before the first letter: what was opened lately, and another way to bring music. */
function Before() {
  const router = useRouter();
  const recent = useRecent();
  const { data: playlists } = useQuery(playlistsQuery);
  return (
    <>
      <Row before={<Side icon="music" />} title="Bring my music from Deezer" detail="Pick among my albums and playlists" after={<Icon name="next" size={20} color={colors.quiet} />} onPress={() => router.push("/deezer")} />
      {recent.length > 0 && <Words style={styles.part}>Lately</Words>}
      {recent.map((r) => {
        if ("person" in r) return <Someone key={`person ${r.person.code}`} person={r.person} />;
        const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === r.album.album_id && p.role === "owner");
        return mine ? <Entry key={r.album.album_id} playlist={mine} /> : <AlbumFound key={r.album.album_id} album={r.album} />;
      })}
    </>
  );
}

const Side = ({ icon }: { icon: "music" }) => (
  <View style={styles.side}>
    <Icon name={icon} size={24} />
  </View>
);

function Results({ text }: { text: string }) {
  const { data: me } = useMe();
  const asked = useDebounced(text, 250);
  const askedDeezer = useDebounced(text, DEEZER_PAUSE);
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const here = useQuery({ ...albumSearchQuery(asked), placeholderData: keepPreviousData });
  const people = useQuery({ ...peopleSearchQuery(asked), enabled: me?.is_guest === false, placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(askedDeezer), enabled: askedDeezer.length >= DEEZER_FROM });

  const mine = searched(playlists, [], text).slice(0, FEW);
  const seen = new Set(playlists.filter((p) => p.kind === "album" && p.role === "owner").map((p) => p.deezer_id));
  const albums = (here.data ?? []).filter((album) => !seen.has(album.album_id));
  albums.forEach((album) => seen.add(album.album_id));
  const isAsked = askedDeezer === text;
  const others = isAsked ? (deezer.data ?? []).filter((album) => !seen.has(album.album_id)) : [];
  const isComing = asked !== text || here.isFetching || (text.length >= DEEZER_FROM && (!isAsked || deezer.isFetching));
  const isEmpty = mine.length + albums.length + others.length + (people.data?.length ?? 0) === 0;
  const error = here.error ?? (isAsked ? deezer.error : null);
  return (
    <>
      {mine.map(({ playlist }) => (
        <Entry key={playlist.playlist_id} playlist={playlist} />
      ))}
      {people.data?.slice(0, FEW).map((person) => (
        <Someone key={person.code} person={person} />
      ))}
      {[...albums, ...others].map((album) => (
        <AlbumFound key={album.album_id} album={album} nbPeople={album.nb_people} />
      ))}
      {isComing ? <ActivityIndicator color={colors.quiet} style={styles.message} /> : error ? <Words style={styles.message}>{error.message}</Words> : isEmpty && <Words style={styles.message}>Nothing by that name</Words>}
    </>
  );
}

function AlbumFound({ album, nbPeople = 0 }: { album: Found; nbPeople?: number }) {
  const open = useOpenAlbum();
  return (
    <Row
      before={<Cover url={album.picture_med} size={50} corner={4} />}
      title={album.title}
      detail={[album.artist, nbPeople > 0 && `ranked by ${plural(nbPeople, "person", "people")}`].filter(Boolean).join(", ")}
      onPressIn={() => ahead.to({ pathname: "/album/[id]", params: { id: album.album_id } })}
      onPress={() => open(album)}
    />
  );
}

function Someone({ person }: { person: Person }) {
  const router = useRouter();
  return (
    <Row
      before={<Face person={person} size={50} />}
      title={person.username}
      onPressIn={() => ahead.person(person)}
      onPress={() => {
        remember({ person });
        router.push({ pathname: "/person/[code]", params: { code: person.code } });
      }}
    />
  );
}

const GAP = 2;
/** How the rows of the wall follow each other: three covers, or a large one beside two. */
const SHAPES = ["left", "row", "right", "row", "row"] as const;
type Block = { shape: (typeof SHAPES)[number]; albums: Found[] };

/** What others rank, as covers edge to edge, then the albums that everyone knows. */
function Wall({ list, onSearch }: { list: object; onSearch: () => void }) {
  const hint = useHint();
  const { data: ranked } = useQuery(albumSearchQuery(""));
  const { data: playlists } = useQuery(playlistsQuery);
  const width = useRoom();
  const blocks = useMemo(() => {
    const known = new Set(ranked?.map((album) => album.album_id));
    const albums: Found[] = [
      ...(ranked ?? []),
      ...FIRST_ALBUMS.filter(({ id }) => !known.has(id)).map((album) => ({ album_id: album.id, title: album.title, artist: album.artist, picture_med: coverUrl(album, 250), picture_big: coverUrl(album, 500) })),
    ];
    return Array.from({ length: Math.floor(albums.length / 3) }, (_, i): Block => ({ shape: SHAPES[i % SHAPES.length]!, albums: albums.slice(i * 3, i * 3 + 3) }));
  }, [ranked]);
  const mine = useMemo(() => new Map(playlists?.filter((p) => p.kind === "album" && p.role === "owner").map((p) => [p.deezer_id, p])), [playlists]);
  const small = (width - 2 * GAP) / 3;
  const large = 2 * small + GAP;
  return (
    <Animated.FlatList
      {...list}
      data={blocks}
      keyExtractor={({ albums }) => String(albums[0]!.album_id)}
      initialNumToRender={6}
      windowSize={5}
      ListHeaderComponent={
        <Pressable accessibilityRole="search" accessibilityLabel={`Search: ${hint}. Or paste a link of Deezer`} onPress={onSearch} style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
          <Icon name="search" size={21} color={colors.quiet} />
          <Words quiet>{hint}</Words>
        </Pressable>
      }
      renderItem={({ item: { shape, albums } }) => {
        const [first, second, third] = albums as [Found, Found, Found];
        const tile = (album: Found, size: number) => <Tile key={album.album_id} album={album} size={size} mine={mine.get(album.album_id)} />;
        if (shape === "row") return <View style={styles.row}>{albums.map((album) => tile(album, small))}</View>;
        const pair = (
          <View style={styles.pair}>
            {tile(second, small)}
            {tile(third, small)}
          </View>
        );
        return (
          <View style={styles.row}>
            {shape === "left" ? tile(first, large) : pair}
            {shape === "left" ? pair : tile(first, large)}
          </View>
        );
      }}
    />
  );
}

const Tile = memo(function Tile({ album, size, mine }: { album: Found; size: number; mine: Playlist | undefined }) {
  return mine ? <MyTile album={album} size={size} mine={mine} /> : <TheirTile album={album} size={size} />;
});

function MyTile({ album, size, mine }: { album: Found; size: number; mine: Playlist }) {
  const choices = useEntryChoices(mine);
  const isLarge = size > 200;
  return (
    <Held href={`/ranking/${mine.playlist_id}`} choices={choices} style={{ width: size }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${album.title}, ${album.artist}, in my music`} style={({ pressed }) => pressed && styles.pressed}>
        <Cover url={album.picture_big ?? album.picture_med} size={size} corner={0} />
        {mine.nb_comparisons > 0 && <Badge playlist={mine} size={isLarge ? 48 : 34} inset={isLarge ? 9 : 6} />}
      </Pressable>
    </Held>
  );
}

function TheirTile({ album, size }: { album: Found; size: number }) {
  const router = useRouter();
  const { album_id: id, title, artist } = album;
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));
  const cover = album.picture_big ?? album.picture_med ?? undefined;
  const href = { pathname: "/album/[id]", params: { id, title, artist, cover } } as const;
  const choices: Choice[] = [
    { title: "Rank it", symbol: "rectangle.split.2x1", onPress: () => add.mutate({ kind: "album", id, title }) },
    { title: "See the album", symbol: "list.number", onPress: () => router.push(href) },
    listenOnDeezer({ kind: "album", deezer_id: id }),
  ];
  return (
    <Held href={href} choices={choices} title={`${title}, ${artist}`} style={{ width: size }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${artist}`} style={({ pressed }) => pressed && styles.pressed}>
        <Cover url={cover ?? null} size={size} corner={0} />
        {add.isPending && <ActivityIndicator color={colors.text} style={[StyleSheet.absoluteFill, styles.adding]} />}
      </Pressable>
    </Held>
  );
}

const styles = StyleSheet.create({
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, marginLeft: SIDE - 16 - 4 },
  seek: { flex: 1 },
  field: { flexDirection: "row", alignItems: "center", gap: 8, height: 46, marginHorizontal: SIDE, marginBottom: 14, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.raised },
  pressed: { opacity: 0.7 },
  part: { paddingTop: 20, paddingBottom: 6, paddingHorizontal: SIDE, fontSize: 15, fontWeight: "600", color: colors.quiet },
  side: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  message: { padding: 30, textAlign: "center" },
  row: { flexDirection: "row", gap: GAP, paddingBottom: GAP },
  pair: { gap: GAP },
  adding: { backgroundColor: "rgba(15, 13, 19, 0.6)" },
});
