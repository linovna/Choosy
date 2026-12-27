import { isStatus, PASSWORD_HINT, passwordProblem } from "@choosy/shared/account";
import { api, session } from "@choosy/shared/api";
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
      say("Password saved. Apple still opens your account");
      void client.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });
  return (
    <FormSheet title="Choose a password">
      <Words quiet>With your email, it opens your account on the site too. Apple asks you to confirm that it is you.</Words>
      <Field label="New password" value={chosen} onChangeText={setChosen} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={PASSWORD_HINT} autoFocus error={save.error?.message} />
      <Button title="Save" isBusy={save.isPending} isOff={!chosen} onPress={() => save.mutate()} />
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
