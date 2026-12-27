import { compact } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { tasteMapQuery, useMe } from "@choosy/shared/queries";
import { tasteStory } from "@choosy/shared/story";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { MapView } from "@/map/view";
import { Over, OVER_HEAD } from "@/pages/over";
import { useShowStory } from "@/story/show";
import { useSharedValue } from "react-native-reanimated";

/** The map of tastes, the whole screen: where I am among everyone, and who is around me. */
export default function Map() {
  const me = useMe();
  const user = me.data;
  const asked = useQuery(tasteMapQuery);
  const map = asked.data;
  const scrolled = useSharedValue(0);
  const isOpen = map && user && map.crowd.length > 0;
  const show = useShowStory();
  const share = () => map?.me && user && show([tasteStory({ me: user, rarity: map.me.rarity })], SITE);
  return (
    <Over scrolled={scrolled} buttons={isOpen && map.me ? [{ icon: "send", label: t("Make a story of my taste"), onPress: share }] : []}>
      {isOpen ? (
        <MapView map={map} user={user} />
      ) : (
        <View style={styles.message}>
          {map ? (
            <>
              <Words kind="title">{t("The map needs a crowd")}</Words>
              <Words quiet>
                {t("It opens once {needed} people have ranked something. There are {people} so far.", { needed: compact(map.people_needed), people: compact(map.nb_people) })}
              </Words>
            </>
          ) : (
            <Missing of={[asked, me]} />
          )}
        </View>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: "center", gap: 10, paddingTop: OVER_HEAD, paddingHorizontal: SIDE },
});
