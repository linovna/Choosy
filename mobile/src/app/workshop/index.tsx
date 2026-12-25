import { useRouter } from "expo-router";
import { Row } from "@/design/row";
import { Over } from "@/pages/over";

export default function Tools() {
  const router = useRouter();
  return (
    <Over title="Workshop">
      <Row title="Pieces" detail="Everything screens are made of" onPress={() => router.push("/workshop/pieces")} />
      <Row title="Records" detail="In the hand, in every skin" onPress={() => router.push("/workshop/records")} />
      <Row title="Map" detail="1,500 people under two fingers" onPress={() => router.push("/workshop/map")} />
      <Row title="Glass" detail="Over covers that scroll" onPress={() => router.push("/workshop/glass")} />
    </Over>
  );
}
