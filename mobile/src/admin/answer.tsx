import { useQuery, type QueryKey, type UseQueryOptions } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Missing } from "@/design/missing";

/** What the server says, or why it does not. While the figures of another period arrive, those shown stay, paler. */
export function Answer<T, K extends QueryKey>({ query, children }: { query: UseQueryOptions<T, Error, T, K>; children: (data: T) => ReactNode }) {
  const asked = useQuery({ ...query, placeholderData: (before) => before });
  if (asked.data === undefined) return <Missing of={[asked]} />;
  return <View style={asked.isPlaceholderData && { opacity: 0.5 }}>{children(asked.data as T)}</View>;
}
