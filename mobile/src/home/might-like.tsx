import type { Album, Reason } from "@choosy/shared/api";
import type { Pick } from "@choosy/shared/for-you";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Held } from "@/design/held";
import { Part, Shelf } from "@/design/part";
import { Words } from "@/design/words";
import { notInterested } from "@/home/from-friends";
import { SHELF_COVER } from "@/home/mixes";

/** Fewer would leave most of the line empty. */
export const ENOUGH_PICKS = 3;

/** Albums I do not have, each with why it is there. */
export function MightLike({ picks, onPutAway }: { picks: Pick[]; onPutAway: (pick: Pick) => void }) {
  if (picks.length < ENOUGH_PICKS) return null;
  return (
    <Part title={t("You might like")}>
      <Shelf>
        {picks.map((pick) => (
          <Suggested key={pick.album_id} album={pick} onPutAway={() => onPutAway(pick)} />
        ))}
      </Shelf>
    </Part>
  );
}

/** One of a shelf. A touch opens it. `hasArtist`: false under a heading that says who it is. */
export function Suggested({ album: { album_id: id, title, artist, picture_big, picture_med, nb_people: people, reason }, hasArtist = true, onPutAway }: { album: Album & { reason: Reason | null }; hasArtist?: boolean; onPutAway: () => void }) {
  return (
    <Held href={{ pathname: "/album/[id]", params: { id, title, artist, cover: picture_big ?? undefined, people } }} choices={[notInterested(onPutAway)]} title={`${title}, ${artist}`} style={styles.album}>
      <Pressable accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <Cover url={picture_big ?? picture_med} size={SHELF_COVER} corner={8} />
        <Words kind="strong" numberOfLines={1} style={styles.title}>
          {title}
        </Words>
        {(reason || hasArtist) && <Why reason={reason} artist={artist} />}
      </Pressable>
    </Held>
  );
}

function whyOf(reason: Reason, artist: string): string {
  if (reason.kind === "taste") return t("Goes with {title}", { title: reason.title! });
  if (reason.kind === "artist") return t("You rank {artist}", { artist });
  if (reason.nb_friends > 1) return tn(reason.nb_friends, "{n} friend ranks it", "{n} friends rank it");
  return t("{name} ranks it", { name: reason.friends[0]!.username });
}

function Why({ reason, artist }: { reason: Reason | null; artist: string }) {
  return (
    <View style={styles.why}>
      {reason?.kind === "friends" && <Faces people={reason.friends.slice(0, 2)} size={20} />}
      <Words kind="small" quiet numberOfLines={1} style={styles.words}>
        {reason ? whyOf(reason, artist) : artist}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  album: { width: SHELF_COVER },
  pressed: { opacity: 0.6 },
  title: { fontSize: 16, lineHeight: 20, paddingTop: 9 },
  why: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 24 },
  words: { flex: 1 },
});
