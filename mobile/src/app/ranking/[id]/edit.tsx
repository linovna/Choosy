import { api, type Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { keep, useMe, usePlaylist, usePlaylistMutation } from "@choosy/shared/queries";
import { launchImageLibraryAsync } from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Field } from "@/design/field";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

export default function Edit() {
  const { data: playlist } = usePlaylist(Number(useLocalSearchParams<"/ranking/[id]/edit">().id));
  return playlist ? <NameAndCover playlist={playlist} /> : null;
}

/** Only for a playlist: the name and the cover of an album are the same for everyone. */
function NameAndCover({ playlist }: { playlist: Playlist }) {
  const router = useRouter();
  const { data: me } = useMe();
  const [title, setTitle] = useState(playlist.title);
  // A picture of the phone, null for the cover on Deezer, undefined to change nothing.
  const [picture, setPicture] = useState<string | null>();
  const shown = picture === undefined ? playlist.picture_big : (picture ?? playlist.own_picture_big);
  const save = usePlaylistMutation(async () => {
    if (picture) await api.uploadCover(playlist.playlist_id, await (await fetch(picture)).blob());
    return api.updatePlaylist(playlist.playlist_id, { title: title.trim(), ...(picture === null && { cover_url: null }) });
  }, keep.playlist);
  const choose = async () => {
    const { assets } = await launchImageLibraryAsync({ mediaTypes: "images", allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (assets?.[0]) setPicture(assets[0].uri);
  };
  return (
    <View style={styles.sheet}>
      <Words kind="heading">{t("Name and cover")}</Words>
      <View style={styles.cover}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Choose a cover among my photos")} disabled={me?.is_guest !== false} onPress={() => void choose()}>
          <Cover url={shown} size={96} corner={6} />
        </Pressable>
        <View style={styles.choices}>
          {me?.is_guest === false && (
            <Pressable accessibilityRole="button" onPress={() => void choose()} style={styles.choice}>
              <Words style={styles.does}>{t("Choose a photo")}</Words>
            </Pressable>
          )}
          {shown !== playlist.own_picture_big && (
            <Pressable accessibilityRole="button" onPress={() => setPicture(null)} style={styles.choice}>
              <Words style={styles.does}>{t("Use the cover on Deezer")}</Words>
            </Pressable>
          )}
          <Words kind="small" quiet>
            {t("Only here: nothing changes on Deezer.")}
          </Words>
        </View>
      </View>
      <Field label={t("Name")} value={title} onChangeText={setTitle} maxLength={200} returnKeyType="done" clearButtonMode="while-editing" />
      {save.error && <Words style={styles.error}>{save.error.message}</Words>}
      <Button title={t("Save")} isBusy={save.isPending} isOff={!title.trim()} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: SIDE, paddingTop: 34, paddingBottom: 6, gap: 18 },
  cover: { flexDirection: "row", alignItems: "center", gap: 18 },
  choices: { flex: 1, minWidth: 0 },
  choice: { minHeight: 44, justifyContent: "center" },
  does: { fontWeight: "600", color: colors.lilac },
  error: { color: colors.danger },
});
