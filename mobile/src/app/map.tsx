import { exact } from "@choosy/shared/format";
import { profilePath } from "@choosy/shared/profile-path";
import { tasteMapQuery, useMe } from "@choosy/shared/queries";
import { rarityInMyWords } from "@choosy/shared/rarity";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Share, StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { MapView } from "@/map/view";
import { Over, OVER_HEAD } from "@/pages/over";
import { useSharedValue } from "react-native-reanimated";

/** The map of tastes, the whole screen: where I am among everyone, and who is around me. */
export default function Map() {
  const { data: user } = useMe();
  const { data: map, error } = useQuery(tasteMapQuery);
  const scrolled = useSharedValue(0);
  const isOpen = map && user && map.crowd.length > 0;
  const share = () => map?.me && user && void Share.share({ message: `${rarityInMyWords(map.me.rarity)}. And you? ${SITE}${profilePath(user)}` }).catch(() => undefined);
  return (
    <Over scrolled={scrolled} buttons={isOpen && map.me ? [{ icon: "send", label: "Share what it says of my taste", onPress: share }] : []}>
      {isOpen ? (
        <MapView map={map} user={user} />
      ) : (
        <View style={styles.message}>
          {map ? (
            <>
              <Words kind="title">The map needs a crowd</Words>
              <Words quiet>
                It opens once {exact(map.people_needed)} people have ranked something. There are {exact(map.nb_people)} so far.
              </Words>
            </>
          ) : error ? (
            <Words>{error.message}</Words>
          ) : (
            <ActivityIndicator color={colors.text} />
          )}
        </View>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: "center", gap: 10, paddingTop: OVER_HEAD, paddingHorizontal: SIDE },
});
