import type { Person, Playlist } from "@choosy/shared/api";
import { coverUrl } from "@choosy/shared/cover-size";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { plural } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { searched } from "@choosy/shared/music-list";
import { albumSearchQuery, deezerSearchQuery, groupSearchQuery, peopleSearchQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { memo, useMemo, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from "react-native";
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
import { Entry, useEntryChoices } from "@/music/entry";
import { Page } from "@/pages/page";
import { FromLink, isLink } from "@/pages/from-link";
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
  return (
    <Page
      title={t("Search // a page")}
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
  const paste = async () => {
    // A link that was copied as one is not a text for the system.
    const text = ((await Clipboard.getStringAsync().catch(() => "")) || (await Clipboard.getUrlAsync().catch(() => null)) || "").trim();
    if (isLink(text)) return onPaste(text);
    // Nothing copied, or the phone refused to read it. The message is under the keyboard.
    Keyboard.dismiss();
    say(t("No link found. Copy one on Deezer, or hold the field to paste it"));
  };
  return (
    <>
      <Row before={<Side icon="music" />} title={t("Bring my music from Deezer")} detail={t("Pick among my albums and playlists")} after={<Icon name="next" size={20} color={colors.quiet} />} onPress={() => router.push("/deezer")} />
      <Row before={<Side icon="link" />} title={t("Paste a link")} detail={t("Of an album or a playlist on Deezer")} onPress={() => void paste()} />
      {recent.length > 0 && <Words style={styles.part}>{t("Lately")}</Words>}
      {recent.map((r) => {
        if ("person" in r) return <Someone key={`person ${r.person.code}`} person={r.person} />;
        const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === r.album.album_id && p.role === "owner");
        return mine ? <Entry key={r.album.album_id} playlist={mine} /> : <AlbumFound key={r.album.album_id} album={r.album} />;
      })}
    </>
  );
}

const Side = ({ icon }: { icon: "music" | "link" }) => (
  <View style={styles.side}>
    <Icon name={icon} size={24} />
  </View>
);

const SCOPES = { all: phrase("All"), albums: phrase("Albums"), mine: phrase("My music"), people: phrase("People"), groups: phrase("Groups") };
type Scope = keyof typeof SCOPES;

/** `only`: one kind of result, in full. */
function Results({ text, only, onOnly }: { text: string; only: Scope; onOnly: (only: Scope) => void }) {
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
  const seen = new Set((only === "albums" ? [] : playlists).filter((p) => p.kind === "album" && p.role === "owner").map((p) => p.deezer_id));
  const albums = (has("albums") ? (here.data ?? []) : []).filter((album) => !seen.has(album.album_id));
  albums.forEach((album) => seen.add(album.album_id));
  const isAsked = askedDeezer === text;
  const others = isAsked && has("albums") ? (deezer.data ?? []).filter((album) => !seen.has(album.album_id)) : [];
  const isComing = asked !== text || here.isFetching || foundPeople.isFetching || foundGroups.isFetching || (has("albums") && text.length >= DEEZER_FROM && (!isAsked || deezer.isFetching));
  const isEmpty = mine.length + albums.length + others.length + people.length + groups.length === 0;
  const error = here.error ?? foundPeople.error ?? foundGroups.error ?? (isAsked ? deezer.error : null);
  const scopes = (Object.keys(SCOPES) as Scope[]).filter((scope) => canSeePeople || scope !== "people");
  const names = scopes.map((scope) => t(SCOPES[scope]));
  return (
    <>
      <View style={styles.scopes}>
        <Chips among={names} value={t(SCOPES[only])} onChange={(name) => onOnly(scopes[names.indexOf(name)]!)} />
      </View>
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

function AlbumFound({ album, nbPeople = 0 }: { album: Found; nbPeople?: number }) {
  const open = useOpenAlbum();
  return (
    <Row
      before={<Cover url={album.picture_med} size={50} corner={4} />}
      title={album.title}
      detail={[album.artist, nbPeople > 0 && t("ranked by {people}", { people: plural(nbPeople, "person", "people") })].filter(Boolean).join(", ")}
      onPressIn={() => ahead.to({ pathname: "/album/[id]", params: { id: album.album_id } })}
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
        <Pressable accessibilityRole="search" accessibilityLabel={t("Search: {hint} of Deezer", { hint })} onPress={onSearch} style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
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
  return (
    <Held href={`/ranking/${mine.playlist_id}`} choices={choices} style={{ width: size }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("{title}, {artist}, in my music", { title: album.title, artist: album.artist })} style={({ pressed }) => pressed && styles.pressed}>
        <Cover url={album.picture_big ?? album.picture_med} size={size} corner={0} />
        {/* That it is there already, and no more: one looks for what is new. */}
        <View style={styles.owned}>
          <Icon name="check" size={14} width={3} />
        </View>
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
}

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
  owned: { position: "absolute", right: 7, bottom: 7, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15, 13, 19, 0.75)" },
  adding: { backgroundColor: "rgba(15, 13, 19, 0.6)" },
});
