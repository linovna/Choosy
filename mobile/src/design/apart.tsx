import type { ReactNode } from "react";
import { View } from "react-native";

/** Around a list that a sheet holds: the system would take one it finds near the top for the whole sheet, and move it under its edge. */
export const Apart = ({ children }: { children: ReactNode }) => <View collapsable={false}>{children}</View>;
