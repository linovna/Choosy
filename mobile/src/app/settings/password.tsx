import { isStatus, PASSWORD_HINT, passwordProblem } from "@choosy/shared/account";
import { api, session } from "@choosy/shared/api";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { say } from "@/design/message";

/** The other phones and browsers are signed out. */
export default function Password() {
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
      router.back();
      say("Password changed. Your other devices are signed out");
    },
  });
  const isWrong = save.error instanceof Error && !(isStatus(save.error, 400) || isStatus(save.error, 403));
  return (
    <FormSheet title="Change my password">
      <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" autoFocus error={save.error && !isWrong ? save.error.message : undefined} />
      <Field label="New password" value={chosen} onChangeText={setChosen} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={PASSWORD_HINT} error={isWrong ? save.error?.message : undefined} />
      <Button title="Change it" isBusy={save.isPending} isOff={!current || !chosen} onPress={() => save.mutate()} />
    </FormSheet>
  );
}
