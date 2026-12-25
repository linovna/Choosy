import { usePlaylist } from "@choosy/shared/queries";
import { useLocalSearchParams } from "expo-router";
import { Over } from "@/pages/over";

export default function Ranking() {
  const { data: playlist } = usePlaylist(Number(useLocalSearchParams<"/ranking/[id]">().id));
  return <Over title={playlist?.title ?? ""}>{null}</Over>;
}
