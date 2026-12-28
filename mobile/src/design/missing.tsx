import { t } from "@choosy/shared/i18n";
import { ApiError } from "@choosy/shared/api";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

interface Asked {
  data: unknown;
  error: Error | null;
  isFetching: boolean;
  refetch: () => unknown;
}

/** Most answers come before: a wheel that only flashes looks like a mistake. */
const PATIENCE = 400;

/**
 * In place of what a screen cannot show yet: that it is on its way, or why it did not come, and the way to ask again. `of`: the
 * requests that the screen waits for. `message`: what a refusal means here. `none`: what it means that all came, and nothing is there.
 */
export function Missing({ of, message, none }: { of: Asked[]; message?: string; none?: string }) {
  const failed = of.filter(({ data, error }) => data === undefined && error);
  const [isLong, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  const error = failed[0]?.error;
  // A refusal would be the same again.
  const isFinal = error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429;
  const isNone = none !== undefined && of.every(({ data }) => data !== undefined);
  const said = isNone ? none : error && ((isFinal ? message : undefined) ?? error.message);
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(said);
  }, [said]);
  if (!said) return <View style={styles.all}>{isLong && <ActivityIndicator accessibilityLabel={t("Loading")} color={colors.text} />}</View>;
  return (
    <View style={styles.all}>
      <Words style={styles.center}>{said}</Words>
      {error && !isFinal && <Button title={t("Try again")} kind="calm" isBusy={failed.some(({ isFetching }) => isFetching)} onPress={() => failed.forEach(({ refetch }) => void refetch())} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignSelf: "stretch", alignItems: "center", gap: 18, minHeight: 60, paddingVertical: 40, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
});
