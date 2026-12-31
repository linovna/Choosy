import type { Album, Person } from "@choosy/shared/api";
import { discoverQuery, useDiscover } from "@choosy/shared/discover";
import { normalize, plural } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { myAlbums, searched } from "@choosy/shared/music-list";
import { albumSearchQuery, deezerSearchQuery, groupSearchQuery, peopleSearchQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { memo, use, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRoom } from "@/design/room";
import { Chips } from "@/design/chips";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { GlassButtons } from "@/design/glass";
import { Held } from "@/design/held";
import { Icon } from "@/design/icon";
import type { Choice } from "@/design/menu";
import { say } from "@/design/message";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { remember, useRecent, type Recent } from "@/device/recent";
import { GroupRow } from "@/groups/group-row";
import { useAdd } from "@/music/bring";
import { Entry } from "@/music/entry";
import { Page } from "@/pages/page";
import { copiedLink, FromLink, isLink } from "@/pages/from-link";
import { PageScroll } from "@/pages/page-scroll";
import { useForget } from "@/pages/forget";
import { useIsCurrent } from "@/pages/pager";
import { listenOnDeezer } from "@/ranking/choices";

/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful there. */
const DEEZER_FROM = 2;
/** Of my own music, and of the people: the albums are what most come for. */
const FEW = 3;

type Found = Extract<Recent, { album: unknown }>["album"];

/** Guests look for nobody, and nobody finds them. */
const useHint = () => (useMe().data?.is_guest ? t("Album, artist or link") : t("Album, artist, person or link"));

/** One field for everything, and what others rank. */
export function Search() {
  /** What is typed; null when the wall shows. */
  const [typed, setTyped] = useState<string | null>(null);
  const [only, setOnly] = useState<Scope>("all");
  const hint = useHint();
  const client = useQueryClient();
  const scroll = use(PageScroll);
  useForget(() => {
    setTyped(null);
    setOnly("all");
    scroll.current?.();
  });
  return (
    <Page
      title={t("Search // a page")}
      // Other albums on the wall.
      onRefresh={typed === null ? () => client.refetchQueries(discoverQuery) : undefined}
      head={
        typed === null ? undefined : (
          <View style={styles.search}>
            <Seek value={typed} onChange={setTyped} hint={hint} label={t("Search, or paste a link of Deezer")} opensKeyboard style={styles.seek} />
            <GlassButtons buttons={[{ icon: "cross", label: t("Close the search"), onPress: () => setTyped(null) }]} />
          </View>
        )
      }
    >
      {(list) =>
        typed === null ? (
          <Wall list={list} onSearch={() => setTyped("")} />
        ) : (
          <Animated.ScrollView {...list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
            {!typed.trim() ? <Before onPaste={setTyped} /> : isLink(typed) ? <FromLink key={typed.trim()} link={typed.trim()} /> : <Results text={typed.trim()} only={only} onOnly={setOnly} />}
          </Animated.ScrollView>
        )
      }
    </Page>
  );
}

function useOpenAlbum() {
  const router = useRouter();
  return ({ album_id, title, artist, picture_med, picture_big }: Found, people = 0) => {
    remember({ album: { album_id, title, artist, picture_med, picture_big } });
    router.push({ pathname: "/album/[id]", params: { id: album_id, title, artist, cover: picture_big ?? picture_med ?? undefined, people } });
  };
}

/** Before the first letter: what was opened lately, and the other ways to bring music. */
function Before({ onPaste }: { onPaste: (link: string) => void }) {
  const router = useRouter();
  const recent = useRecent();
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = myAlbums(playlists);
  const toShow = recent.filter((r) => "person" in r || !mine.has(r.album.album_id));
  const paste = async () => {
    const link = await copiedLink();
    if (link) return onPaste(link);
    say(t("No link found. Copy one on Deezer, or hold the field to paste it"));
  };
  return (
    <>
      <Row before={<Side icon="music" />} title={t("Bring my music from Deezer")} detail={t("Pick among my albums and playlists")} after={<Icon name="next" size={20} color={colors.quiet} />} onPress={() => router.push("/deezer")} />
      <Row before={<Side icon="link" />} title={t("Paste a link")} detail={t("Of an album or a playlist on Deezer")} onPress={() => void paste()} />
      {toShow.length > 0 && <Words style={styles.part}>{t("Lately")}</Words>}
      {toShow.map((r) => ("person" in r ? <Someone key={`person ${r.person.code}`} person={r.person} /> : <AlbumFound key={r.album.album_id} album={r.album} />))}
    </>
  );
}

const Side = ({ icon }: { icon: "music" | "link" | "covers" }) => (
  <View style={styles.side}>
    <Icon name={icon} size={24} />
  </View>
);

const SCOPES = { all: phrase("All"), albums: phrase("Albums"), mine: phrase("My music"), people: phrase("People"), groups: phrase("Groups") };
type Scope = keyof typeof SCOPES;

/** `only`: one kind of result, in full. */
function Results({ text, only, onOnly }: { text: string; only: Scope; onOnly: (only: Scope) => void }) {
  const router = useRouter();
  const has = (scope: Scope) => only === "all" || only === scope;
  const few = <T,>(scope: Scope, found: T[] | undefined): T[] => (only === "all" ? (found ?? []).slice(0, FEW) : only === scope ? (found ?? []) : []);
  const { data: me } = useMe();
  const asked = useDebounced(text, 250);
  const askedDeezer = useDebounced(text, DEEZER_PAUSE);
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const here = useQuery({ ...albumSearchQuery(asked), enabled: has("albums"), placeholderData: keepPreviousData });
  const canSeePeople = me?.is_guest === false;
  const foundPeople = useQuery({ ...peopleSearchQuery(asked), enabled: canSeePeople && has("people"), placeholderData: keepPreviousData });
  const foundGroups = useQuery({ ...groupSearchQuery(asked), enabled: has("groups"), placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(askedDeezer), enabled: has("albums") && askedDeezer.length >= DEEZER_FROM });

  const mine = few("mine", searched(playlists, [], text));
  const people = few("people", foundPeople.data);
  const groups = few("groups", foundGroups.data);
  // Mine are above, unless only the others were asked for.
  const seen = new Set(only === "albums" ? [] : myAlbums(playlists).keys());
  const albums = (has("albums") ? (here.data ?? []) : []).filter((album) => !seen.has(album.album_id));
  albums.forEach((album) => seen.add(album.album_id));
  const isAsked = askedDeezer === text;
  const others = isAsked && has("albums") ? (deezer.data ?? []).filter((album) => !seen.has(album.album_id)) : [];
  const isComing = asked !== text || here.isFetching || foundPeople.isFetching || foundGroups.isFetching || (has("albums") && text.length >= DEEZER_FROM && (!isAsked || deezer.isFetching));
  // Of an artist, the search only gives the closest ones.
  const artist = [...(here.data ?? []), ...others, ...mine.map(({ playlist }) => playlist)].find((found) => found.artist && normalize(found.artist) === normalize(text))?.artist;
  const isEmpty = mine.length + albums.length + others.length + people.length + groups.length === 0;
  const error = here.error ?? foundPeople.error ?? foundGroups.error ?? (isAsked ? deezer.error : null);
  const scopes = (Object.keys(SCOPES) as Scope[]).filter((scope) => canSeePeople || scope !== "people");
  const names = scopes.map((scope) => t(SCOPES[scope]));
  return (
    <>
      <View style={styles.scopes}>
        <Chips among={names} value={t(SCOPES[only])} onChange={(name) => onOnly(scopes[names.indexOf(name)]!)} />
      </View>
      {artist && has("albums") && (
        <Row before={<Side icon="covers" />} title={t("All the albums of {artist}", { artist })} after={<Icon name="next" size={20} color={colors.quiet} />} onPress={() => router.push({ pathname: "/artist", params: { name: artist } })} />
      )}
      {mine.map(({ playlist }) => (
        <Entry key={playlist.playlist_id} playlist={playlist} />
      ))}
      {people.map((person) => (
        <Someone key={person.code} person={person} />
      ))}
      {groups.map((group) => (
        <GroupRow key={group.code} group={group} size={50} />
      ))}
      {[...albums, ...others].map((album) => (
        <AlbumFound key={album.album_id} album={album} nbPeople={album.nb_people} />
      ))}
      {isComing ? <ActivityIndicator color={colors.quiet} style={styles.message} /> : error ? <Words style={styles.message}>{error.message}</Words> : isEmpty && <Words style={styles.message}>{t("Nothing by that name")}</Words>}
    </>
  );
}

/** `by`: said instead of its artist, where they all have the same. */
export function AlbumFound({ album, by = album.artist, nbPeople = 0 }: { album: Found; by?: string; nbPeople?: number }) {
  const open = useOpenAlbum();
  return (
    <Row
      before={<Cover url={album.picture_med} size={50} corner={4} />}
      title={album.title}
      detail={[by, nbPeople > 0 && t("ranked by {people}", { people: plural(nbPeople, "person", "people") })].filter(Boolean).join(", ")}
      onPressIn={() => ahead.to({ pathname: "/album/[id]", params: { id: album.album_id, people: nbPeople } })}
      onPress={() => open(album, nbPeople)}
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
type Block = { shape: (typeof SHAPES)[number]; albums: Album[] };

/** Albums of Choosy as covers edge to edge, others each time one comes back after a while. */
function Wall({ list, onSearch }: { list: object; onSearch: () => void }) {
  const hint = useHint();
  const { albums, isStale, isAdding, renew, addMore } = useDiscover();
  const isCurrent = useIsCurrent();
  const scroll = use(PageScroll);
  // Asked as one arrives only: the wall does not change while one looks at it.
  useEffect(() => {
    if (!isCurrent || !isStale) return;
    scroll.current?.();
    void renew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCurrent]);
  const width = useRoom();
  const blocks = useMemo(
    () => Array.from({ length: Math.floor((albums?.length ?? 0) / 3) }, (_, i): Block => ({ shape: SHAPES[i % SHAPES.length]!, albums: albums!.slice(i * 3, i * 3 + 3) })),
    [albums],
  );
  const small = (width - 2 * GAP) / 3;
  const large = 2 * small + GAP;
  return (
    <Animated.FlatList
      {...list}
      data={blocks}
      keyExtractor={({ albums }) => String(albums[0]!.album_id)}
      initialNumToRender={6}
      windowSize={5}
      onEndReached={addMore}
      onEndReachedThreshold={2}
      ListHeaderComponent={
        <Pressable accessibilityRole="search" accessibilityLabel={t("Search: {hint} of Deezer", { hint })} onPress={onSearch} style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
          <Icon name="search" size={21} color={colors.quiet} />
          <Words quiet>{hint}</Words>
        </Pressable>
      }
      ListFooterComponent={isAdding ? <ActivityIndicator color={colors.quiet} style={styles.message} /> : undefined}
      renderItem={({ item: { shape, albums } }) => {
        const [first, second, third] = albums as [Album, Album, Album];
        const tile = (album: Album, size: number) => <Tile key={album.album_id} album={album} size={size} />;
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

const Tile = memo(function Tile({ album, size }: { album: Album; size: number }) {
  const router = useRouter();
  const { album_id: id, title, artist } = album;
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));
  const cover = album.picture_big ?? album.picture_med ?? undefined;
  const href = { pathname: "/album/[id]", params: { id, title, artist, cover, people: album.nb_people } } as const;
  const choices: Choice[] = [
    { title: t("Rank it"), symbol: "rectangle.split.2x1", onPress: () => add.mutate({ kind: "album", id, title }) },
    { title: t("See the album"), symbol: "list.number", onPress: () => router.push(href) },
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
});

const styles = StyleSheet.create({
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, marginLeft: SIDE - 16 - 4 },
  seek: { flex: 1 },
  field: { flexDirection: "row", alignItems: "center", gap: 8, height: 46, marginHorizontal: SIDE, marginBottom: 14, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.raised },
  pressed: { opacity: 0.7 },
  part: { paddingTop: 20, paddingBottom: 6, paddingHorizontal: SIDE, fontSize: 15, fontWeight: "600", color: colors.quiet },
  side: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  scopes: { paddingTop: 4, paddingBottom: 10 },
  message: { padding: 30, textAlign: "center" },
  row: { flexDirection: "row", gap: GAP, paddingBottom: GAP },
  pair: { gap: GAP },
  adding: { backgroundColor: "rgba(15, 13, 19, 0.6)" },
});
