import { t } from "@choosy/shared/i18n";
import type { ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { forgetQueries } from "@/device/queries";

/** Within this long, in ms, the same screen has failed twice: what was kept had nothing to do with it. */
const SOON = 20_000;
let mended = -Infinity;

/**
 * In place of a screen that cannot be drawn. It may be because of an answer kept on the phone, which would make it fail each time the
 * app opens: they are forgotten, and the app starts again by itself. Only the second time does it say so.
 */
export function Broken({ retry }: Pick<ErrorBoundaryProps, "retry">) {
  const [isAgain] = useState(() => Date.now() - mended < SOON);
  useEffect(() => {
    // The first screen may not have been drawn yet.
    SplashScreen.hide();
    if (isAgain) return;
    mended = Date.now();
    forgetQueries();
    void retry();
  }, [isAgain, retry]);
  return (
    <View style={styles.all}>
      {isAgain && (
        <>
          <Words style={styles.words}>{t("This page stopped working. Reloading usually fixes it.")}</Words>
          <Button title={t("Try again")} onPress={() => (forgetQueries(), void retry())} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, justifyContent: "center", gap: 24, padding: 32, backgroundColor: colors.page },
  words: { textAlign: "center" },
});
