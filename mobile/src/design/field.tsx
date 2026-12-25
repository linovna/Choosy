import type { Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** Something to type in a form, with its name above it. */
export function Field({ label, error, ref, style, ...input }: TextInputProps & { label: string; error?: string; ref?: Ref<TextInputInstance> }) {
  return (
    <View style={styles.all}>
      <Words kind="small" quiet>
        {label}
      </Words>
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
