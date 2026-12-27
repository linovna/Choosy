import { api, type Person, type ReportReason } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { profileQuery } from "@choosy/shared/queries";
import { REPORT_REASONS } from "@choosy/shared/report";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { OnOff } from "@/design/on-off";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";
import { useBlock } from "@/people/block";

export default function Report() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data: profile } = useQuery(profileQuery(code));
  return profile ? <ReportForm person={profile.user} /> : null;
}

/** What is wrong, then what helps to understand it. */
function ReportForm({ person }: { person: Person }) {
  const router = useRouter();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [blocksToo, setBlocksToo] = useState(false);
  const { block, isPending: isBlocking } = useBlock();
  const send = useMutation({
    mutationFn: (reason: ReportReason) => api.report({ code: person.code, reason, details: details.trim() }),
    onSuccess: async () => {
      if (blocksToo) return block(person);
      goBack(router);
      say(t("Thank you, we will look into it"));
    },
  });
  return (
    <FormSheet title={t("Report {name}", { name: person.username })}>
      <Words quiet>{reason ? t("They will not know.") : t("They will not know. What is wrong?")}</Words>
      <View accessibilityRole="radiogroup">
        {(Object.keys(REPORT_REASONS) as ReportReason[])
          .filter((value) => reason === null || value === reason)
          .map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === reason }}
              onPress={() => setReason(value === reason ? null : value)}
              style={({ pressed }) => [styles.reason, pressed && styles.pressed]}
            >
              <Words style={styles.what}>{t(REPORT_REASONS[value])}</Words>
              <Icon name={value === reason ? "check" : "next"} size={20} color={value === reason ? colors.lilac : colors.quiet} />
            </Pressable>
          ))}
      </View>
      {reason && (
        <>
          <Field label={t("Details, if they help")} value={details} onChangeText={setDetails} maxLength={500} returnKeyType="done" />
          <View style={styles.wide}>
            <OnOff title={t("Block {name} too", { name: person.username })} value={blocksToo} onChange={setBlocksToo} />
          </View>
          {send.error && <Words style={styles.error}>{send.error.message}</Words>}
          <Button title={t("Send")} isBusy={send.isPending || isBlocking} onPress={() => send.mutate(reason)} />
        </>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  reason: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52 },
  what: { flex: 1 },
  wide: { marginHorizontal: -SIDE },
  pressed: { opacity: 0.6 },
  error: { color: colors.danger },
});
