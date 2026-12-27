import { emailError } from "@choosy/shared/account";
import { api, type User } from "@choosy/shared/api";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

export default function EditEmail() {
  const router = useRouter();
  const { data: me } = useMe();
  if (!me) return null;
  if (me.has_password !== false) return <Another me={me} />;
  return (
    <FormSheet title="My email">
      <Words quiet>To change it, choose a password first: it confirms that it is you.</Words>
      <Button title="Choose a password" onPress={() => router.replace("/settings/password")} />
    </FormSheet>
  );
}

/** The password is only asked for once the email is another one. */
function Another({ me }: { me: User }) {
  const router = useRouter();
  const [email, setEmail] = useState(me.email);
  const [password, setPassword] = useState("");
  const isNew = email.trim().toLowerCase() !== me.email;
  const save = useProfileMutation(() => api.updateMe({ email: email.trim(), current_password: password }));
  return (
    <FormSheet title="My email">
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" autoFocus clearButtonMode="while-editing" error={save.error ? (emailError(save.error) ?? save.error.message) : undefined} />
      {isNew && <Field label="Current password, to confirm" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />}
      <Button title="Save" isBusy={save.isPending} isOff={!isNew || !email.trim() || !password} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
  );
}
