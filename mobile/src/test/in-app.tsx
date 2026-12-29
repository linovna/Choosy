import { say } from "@/design/message";
import { createQueryClient } from "@choosy/shared/queries";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "@/device/connect";

const PHONE = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, right: 0, bottom: 34, left: 0 } };

/** What was done is otherwise forgotten after five minutes, which Jest would wait for. What fails is asked again as in the app, at once. */
export function testClient() {
  const client = createQueryClient(say, Infinity);
  const { mutations, queries, ...options } = client.getDefaultOptions();
  client.setDefaultOptions({ ...options, queries: { ...queries, retryDelay: 0 }, mutations: { ...mutations, gcTime: Infinity } });
  return client;
}

/** Shows something with what the app puts around every screen. */
export const inApp = (what: ReactElement, client: QueryClient = testClient()) =>
  render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={PHONE}>
        <QueryClientProvider client={client}>{what}</QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
