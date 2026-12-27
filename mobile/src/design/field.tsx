import type { Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** Something to type in a form, with its name above it. `isAlone`: what is around it already says the name, which is only read aloud. */
export function Field({ label, isAlone = false, error, ref, style, ...input }: TextInputProps & { label: string; isAlone?: boolean; error?: string; ref?: Ref<TextInputInstance> }) {
  return (
    <View style={styles.all}>
      {!isAlone && (
        <Words kind="small" quiet>
          {label}
        </Words>
      )}
      <TextInput ref={ref} accessibilityLabel={label} placeholderTextColor={colors.quiet} selectionColor={colors.lilac} keyboardAppearance="dark" maxFontSizeMultiplier={1.3} {...input} style={[styles.input, style, error !== undefined && styles.wrong]} />
      {error !== undefined && (
        <Words kind="small" style={styles.error}>
          {error}
        </Words>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 6 },
  input: { height: 54, borderRadius: 16, paddingHorizontal: 16, fontSize: 17, color: colors.text, backgroundColor: colors.line },
  wrong: { borderWidth: 1.5, borderColor: colors.danger },
  error: { color: colors.danger },
});
