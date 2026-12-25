import type { Ref } from "react";
import { StyleSheet, TextInput, View, type StyleProp, type TextInputInstance, type ViewStyle } from "react-native";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";

interface SeekProps {
  value: string;
  onChange: (text: string) => void;
  /** What can be typed. */
  hint: string;
  label: string;
  opensKeyboard?: boolean;
  onSubmit?: () => void;
  ref?: Ref<TextInputInstance>;
  style?: StyleProp<ViewStyle>;
}

/** The field of a search. */
export function Seek({ value, onChange, hint, label, opensKeyboard = false, onSubmit, ref, style }: SeekProps) {
  return (
    <View style={[styles.field, style]}>
      <Icon name="search" size={21} color={colors.quiet} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChange}
        placeholder={hint}
        placeholderTextColor={colors.quiet}
        accessibilityLabel={label}
        autoFocus={opensKeyboard}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        keyboardAppearance="dark"
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        selectionColor={colors.lilac}
        maxFontSizeMultiplier={1.3}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.raised },
  input: { flex: 1, height: "100%", fontSize: 17, color: colors.text },
});
