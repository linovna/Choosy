import type { ComponentProps } from "react";
import type { Stack } from "expo-router";
import { colors } from "@/design/theme";

/**
 * A screen shown as a sheet of the system, as high as what it holds, over what one was looking at. The stack that holds it gives this:
 * from inside the screen, it comes too late.
 */
export const SHEET = {
  presentation: "formSheet",
  sheetAllowedDetents: "fitToContents",
  sheetGrabberVisible: true,
  sheetCornerRadius: 30,
  contentStyle: { backgroundColor: colors.sheet },
} satisfies Exclude<ComponentProps<typeof Stack.Screen>["options"], undefined>;
