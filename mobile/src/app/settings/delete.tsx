import { api } from "@choosy/shared/api";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { say } from "@/design/message";
import { Words } from "@/design/words";
import { signOut } from "@/device/sign-out";

export default function DeleteAccount() {
  const [password, setPassword] = useState("");
  const remove = useMutation({
    mutationFn: () => api.deleteAccount(password),
    onSuccess: () => {
      signOut();
      say("Account deleted");
    },
  });
  return (
    <FormSheet title="Delete my account?">
      <Words quiet>Your rankings, playlists and friends are erased for good. The playlists you share disappear for the others too.</Words>
      <Field label="Current password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoFocus error={remove.error?.message} />
      <Button title="Delete for good" kind="danger" isBusy={remove.isPending} isOff={!password} onPress={() => remove.mutate()} />
    </FormSheet>
  );
}
