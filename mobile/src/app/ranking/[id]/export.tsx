import { t } from "@choosy/shared/i18n";
import { tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { fileName, rankingFile, rankingText, serviceFor } from "@choosy/shared/ranking-file";
import { useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Directory, File, Paths } from "expo-file-system";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Share, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { FormSheet } from "@/design/form-sheet";
import { say } from "@/design/message";
import { Missing } from "@/design/missing";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** Deezer lets no new app write a playlist (docs/adr/001-OAuth_removal.md): the ranking leaves as a file, that a service of transfer puts there. */
export default function Export() {
  const id = Number(useLocalSearchParams<"/ranking/[id]">().id);
  const mine = usePlaylist(id);
  const songs = useQuery(tracksQuery(id));
  const [isShared, setShared] = useState(false);
  if (!mine.data || !songs.data) return <Missing of={[mine, songs]} />;
  const { title } = mine.data;
  // Those that no duel has met yet are at the end, as on the page.
  const tracks = [...songs.data.filter((s) => s.matches_played > 0), ...songs.data.filter((s) => s.matches_played === 0)].map(({ track }) => track);
  const service = serviceFor(tracks.length);
  const share = async () => {
    try {
      const folder = new Directory(Paths.cache, "rankings");
      folder.create({ intermediates: true, idempotent: true });
      const file = new File(folder, fileName(title));
      file.create({ overwrite: true });
      file.write(rankingFile(tracks));
      const { action } = await Share.share({ url: file.uri });
      if (action === Share.sharedAction) setShared(true);
    } catch {
      say(t("The file could not be made. Copy the list instead"));
    }
  };
  const copy = async () => {
    if (await Clipboard.setStringAsync(rankingText(tracks)).catch(() => false)) say(t("The list is copied"));
  };
  const steps = [
    t("Save the file: “Save to Files”."),
    t("On {service}, which is free, open this file and sign in to Deezer.", { service: service.name }),
    t("Your playlist is on Deezer, in the order of your ranking."),
  ];
  return (
    <FormSheet title={t("Make a playlist of it")}>
      <Words quiet>{t("Deezer does not let Choosy write there. Another service does it from a file:")}</Words>
      <View style={styles.steps}>
        {steps.map((step, i) => (
          <View key={step} style={styles.step} accessible>
            <Words kind="strong" style={styles.number}>
              {i + 1}
            </Words>
            <Words style={styles.words}>{step}</Words>
          </View>
        ))}
      </View>
      {tracks.length > service.most && <Words kind="small" quiet>{t("For free, it takes your first {n} songs.", { n: service.most })}</Words>}
      <Button title={t("Save the file")} kind={isShared ? "calm" : "main"} onPress={() => void share()} />
      <Button title={t("Open {service}", { service: service.name })} kind={isShared ? "main" : "calm"} onPress={() => void Linking.openURL(service.url)} />
      <Button title={t("Copy the list as text")} kind="plain" onPress={() => void copy()} />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  steps: { gap: 12 },
  step: { flexDirection: "row", gap: 12 },
  number: { width: 16, color: colors.lilac },
  words: { flex: 1 },
});
