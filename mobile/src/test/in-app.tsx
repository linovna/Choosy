import { createQueryClient } from "@choosy/shared/queries";
import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "@/device/connect";

const PHONE = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, right: 0, bottom: 34, left: 0 } };

/** Shows something with what the app puts around every screen. */
export const inApp = (what: ReactElement) =>
  render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={PHONE}>
        <QueryClientProvider client={createQueryClient(Infinity)}>{what}</QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
