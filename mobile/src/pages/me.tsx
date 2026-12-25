import { playlistsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Face } from "@/design/face";
import type { GlassButton } from "@/design/glass";
import { SIDE } from "@/design/theme";
import { Row } from "@/design/row";
import { Page } from "@/pages/page";

export function Me() {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const buttons: GlassButton[] = [
    ...(__DEV__ ? [{ icon: "covers", label: "Workshop", onPress: () => router.push("/workshop") } as const] : []),
    { icon: "gear", label: "Settings", onPress: () => router.push("/settings") },
  ];
  return (
    <Page title="Me" buttons={buttons}>
      {me && <Row before={<Face person={me} size={64} />} title={me.is_guest ? "Guest" : me.username} />}
      {/* Only once there is something to keep. */}
      {me?.is_guest && playlists?.some((p) => p.nb_comparisons > 0) && (
        <View style={styles.keep}>
          <Button title="Create an account" onPress={() => router.push("/account")} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({ keep: { paddingTop: 12, paddingHorizontal: SIDE } });
