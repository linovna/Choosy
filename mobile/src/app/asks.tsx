import { t } from "@choosy/shared/i18n";
import { asksQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { AskedRow } from "@/invite/asked";
import { Over } from "@/pages/over";

/** All that friends ask me to rank, the latest first. */
export default function Asks() {
  const known = useQuery(asksQuery);
  const asks = known.data?.received;
  return (
    <Over title={t("They ask you to rank")}>
      {!asks ? <Missing of={[known]} /> : asks.length === 0 ? <Words quiet style={styles.none}>{t("All answered")}</Words> : asks.map((ask) => <AskedRow key={ask.token} ask={ask} />)}
    </Over>
  );
}

const styles = StyleSheet.create({ none: { paddingHorizontal: SIDE } });
