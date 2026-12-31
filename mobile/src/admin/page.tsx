import type { AdminDays } from "@choosy/shared/api";
import { PERIODS } from "@choosy/shared/admin";
import { useMe } from "@choosy/shared/queries";
import { Redirect } from "expo-router";
import { useSyncExternalStore, type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { Chips } from "@/design/chips";
import { Missing } from "@/design/missing";
import { Over } from "@/pages/over";

/** A screen for the people who run Choosy. The server answers nobody else: this only spares the others an empty one. */
export function AdminPage({ children, ...over }: ComponentProps<typeof Over>) {
  const asked = useMe();
  if (asked.data?.is_admin === false) return <Redirect href="/" />;
  return <Over {...over}>{asked.data ? children : <Missing of={[asked]} />}</Over>;
}

/** The same for all these screens, until the app is closed. */
let period: AdminDays = 30;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const usePeriod = () => useSyncExternalStore(subscribe, () => period);

const nameOf = (days: AdminDays) => `${days} days`;

/** Up to today. */
export function Period() {
  const days = usePeriod();
  return (
    <View style={styles.period}>
      <Chips
        among={PERIODS.map(nameOf)}
        value={nameOf(days)}
        onChange={(name) => {
          period = PERIODS.find((n) => nameOf(n) === name) ?? period;
          listeners.forEach((listener) => listener());
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ period: { paddingTop: 4, paddingBottom: 18 } });
