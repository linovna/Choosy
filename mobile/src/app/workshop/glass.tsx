import { playlistsQuery } from "@choosy/shared/queries";
import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { useWindowDimensions, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { Cover } from "@/design/cover";
import { Glass, GlassButtons } from "@/design/glass";
import { BAR } from "@/design/theme";
import { Words } from "@/design/words";
import { Over } from "@/pages/over";

const nothing = () => undefined;

/** The hardest for glass: many covers that pass quickly under it. */
export default function GlassOverCovers() {
  const { width } = useWindowDimensions();
  const still = useSharedValue(0);
  const { data = [] } = useQuery(playlistsQuery);
  const covers = data.flatMap(({ picture_big, picture_med }) => picture_big ?? picture_med ?? []);
  const many = covers.length > 0 ? Array.from({ length: 600 }, (_, i) => covers[(i * 7) % covers.length]!) : [];
  return (
    <Over scrolled={still} buttons={[{ icon: "send", label: "Send", onPress: nothing }, { icon: "more", label: "More", onPress: nothing }]}>
      <FlashList data={many} numColumns={3} renderItem={({ item }) => <Cover url={item} size={width / 3} corner={0} />} />
      <Glass style={{ position: "absolute", left: BAR.side, right: BAR.side, bottom: BAR.bottom, height: BAR.height, borderRadius: 32, alignItems: "center", justifyContent: "center" }}>
        <Words kind="strong">Over covers that scroll</Words>
      </Glass>
      <View style={{ position: "absolute", left: 20, bottom: 110 }}>
        <GlassButtons buttons={[{ icon: "plus", label: "Add", onPress: nothing }]} />
      </View>
    </Over>
  );
}
