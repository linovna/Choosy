import { api, MAX_FEEDBACK, type FeedbackKind } from "@choosy/shared/api";
import { CONTACT } from "@choosy/shared/contact";
import { FEEDBACK } from "@choosy/shared/feedback";
import { t } from "@choosy/shared/i18n";
import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Linking, Pressable, StyleSheet } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { Words } from "@/design/words";
import { ideaMemory } from "@/feedback/idea-memory";
import { goBack } from "@/pages/go-home";

/** An idea, or what does not work. The thanks stay in the sheet: it may be over the end of a mix, which would hide a message. */
export default function WriteFeedback() {
  const router = useRouter();
  const asked = useLocalSearchParams<{ kind?: FeedbackKind }>().kind;
  const kind = asked === "problem" ? "problem" : "idea";
  const { title, ask, thanks } = FEEDBACK[kind];
  const [words, setWords] = useState("");
  const send = useMutation({
    mutationFn: () => api.sendFeedback({ kind, words: words.trim() }),
    onSuccess: () => {
      if (kind === "idea") ideaMemory.settled();
      AccessibilityInfo.announceForAccessibility(t("Thank you. {thanks}", { thanks: t(thanks) }));
    },
  });
  if (send.isSuccess) {
    return (
      <FormSheet title={t("Thank you")}>
        <Words quiet>{t(thanks)}</Words>
        <Button title={t("Done")} onPress={() => goBack(router)} />
      </FormSheet>
    );
  }
  return (
    <FormSheet title={t(title)}>
      <Field label={t(ask)} value={words} onChangeText={setWords} maxLength={MAX_FEEDBACK} multiline autoFocus style={styles.words} error={send.error?.message} />
      <Button title={t("Send")} isBusy={send.isPending} isOff={!words.trim()} onPress={() => send.mutate()} />
      {kind === "problem" && CONTACT !== "" && (
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`mailto:${CONTACT}`).catch(() => undefined)}
          style={({ pressed }) => [styles.answer, pressed && styles.pressed]}
        >
          <Words kind="small" quiet style={styles.centred}>
            {t("Need an answer? Write to {email}", { email: CONTACT })}
          </Words>
        </Pressable>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  words: { height: 132, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" },
  answer: { minHeight: 44, justifyContent: "center" },
  centred: { textAlign: "center" },
  pressed: { opacity: 0.6 },
});
