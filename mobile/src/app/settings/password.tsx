import { isStatus, passwordHint, passwordProblem } from "@choosy/shared/account";
import { api, session } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { meQuery, useMe } from "@choosy/shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { say } from "@/design/message";
import { Words } from "@/design/words";
import { askApple } from "@/device/apple";
import { goBack } from "@/pages/go-home";

export default function Password() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.has_password === false ? <First /> : <Another />;
}

/** The account opens with Apple, which also confirms who chooses the password. */
function First() {
  const router = useRouter();
  const client = useQueryClient();
  const [chosen, setChosen] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const problem = passwordProblem(chosen);
      if (problem) throw new Error(problem);
      const given = await askApple();
      if (!given) return;
      session.set((await api.changePassword({ apple: given.proof, new_password: chosen })).access_token);
      goBack(router);
      say(t("Password saved. Apple still opens your account"));
      void client.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });
  return (
    <FormSheet title={t("Choose a password // in the settings")}>
      <Words quiet>{t("With your email, it opens your account on the site too. Apple asks you to confirm that it is you.")}</Words>
      <Field label={t("New password")} value={chosen} onChangeText={setChosen} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={passwordHint()} autoFocus error={save.error?.message} />
      <Button title={t("Save")} isBusy={save.isPending} isOff={!chosen} onPress={() => save.mutate()} />
    </FormSheet>
  );
}

/** The other phones and browsers are signed out. */
function Another() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [chosen, setChosen] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const problem = passwordProblem(chosen);
      if (problem) throw new Error(problem);
      session.set((await api.changePassword({ current_password: current, new_password: chosen })).access_token);
    },
    onSuccess: () => {
      goBack(router);
      say(t("Password changed. Your other devices are signed out"));
    },
  });
  const isWrong = save.error instanceof Error && !(isStatus(save.error, 400) || isStatus(save.error, 403));
  return (
    <FormSheet title={t("Change my password")}>
      <Field label={t("Current password")} value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" autoFocus error={save.error && !isWrong ? save.error.message : undefined} />
      <Field label={t("New password")} value={chosen} onChangeText={setChosen} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={passwordHint()} error={isWrong ? save.error?.message : undefined} />
      <Button title={t("Change it")} isBusy={save.isPending} isOff={!current || !chosen} onPress={() => save.mutate()} />
    </FormSheet>
  );
}
