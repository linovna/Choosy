import { t } from "@choosy/shared/i18n";
import { friendsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Over } from "@/pages/over";
import { RequestRow } from "@/people/request";

/** All those who want to be my friend, the latest first. */
export default function Requests() {
  const known = useQuery(friendsQuery);
  const people = known.data?.received;
  return (
    <Over title={t("Friend requests")}>
      {!people ? <Missing of={[known]} /> : people.length === 0 ? <Words quiet style={styles.none}>{t("All answered")}</Words> : people.map((person) => <RequestRow key={person.user_id} person={person} />)}
    </Over>
  );
}

const styles = StyleSheet.create({ none: { paddingHorizontal: SIDE } });
