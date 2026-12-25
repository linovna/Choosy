import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator } from "react-native";
import { Face } from "@/design/face";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { Over } from "@/pages/over";

/** Bare, until the step of the plan about people. */
export default function Person() {
  const { code } = useLocalSearchParams<"/person/[code]">();
  const { data: profile, error } = useQuery(profileQuery(code));
  return (
    <Over>
      {profile ? <Row before={<Face person={profile.user} size={88} />} title={profile.user.username} /> : error ? <Words>{error.message}</Words> : <ActivityIndicator color={colors.text} />}
    </Over>
  );
}
