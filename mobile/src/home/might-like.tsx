import type { Reason } from "@choosy/shared/api";
import type { Pick } from "@choosy/shared/for-you";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Part, Shelf } from "@/design/part";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { SHELF_COVER } from "@/home/mixes";

/** Fewer would leave most of the line empty. */
const ENOUGH = 3;

/** Albums I do not have, each with why it is there. */
export function MightLike({ picks }: { picks: Pick[] }) {
  const router = useRouter();
  if (picks.length < ENOUGH) return null;
  return (
    <Part title="You might like">
      <Shelf>
        {picks.map(({ album_id, title, artist, picture_big, picture_med, reason }) => (
          <Pressable
            key={album_id}
            accessibilityRole="button"
            onPressIn={() => ahead.to({ pathname: "/album/[id]", params: { id: album_id } })}
            onPress={() => router.push({ pathname: "/album/[id]", params: { id: album_id, title, artist, cover: picture_big ?? undefined } })}
            style={({ pressed }) => [styles.album, pressed && styles.pressed]}
          >
            <Cover url={picture_big ?? picture_med} size={SHELF_COVER} corner={8} />
            <Words kind="strong" numberOfLines={1} style={styles.title}>
              {title}
            </Words>
            <Why reason={reason} artist={artist} />
          </Pressable>
        ))}
      </Shelf>
    </Part>
  );
}

function Why({ reason, artist }: { reason: Reason | null; artist: string }) {
  const words = !reason ? artist : reason.kind === "taste" ? `Goes with ${reason.title}` : reason.kind === "artist" ? `You rank ${artist}` : reason.nb_friends > 1 ? `${reason.nb_friends} friends rank it` : `${reason.friends[0]?.username} ranks it`;
  return (
    <View style={styles.why}>
      {reason?.kind === "friends" && <Faces people={reason.friends.slice(0, 2)} size={20} />}
      <Words kind="small" quiet numberOfLines={1} style={styles.words}>
        {words}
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
