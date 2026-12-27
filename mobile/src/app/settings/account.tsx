import { emailError } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, type User } from "@choosy/shared/api";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

export default function EditAccount() {
  const { data: me } = useMe();
  return me ? <NameAndEmail me={me} /> : null;
}

function NameAndEmail({ me }: { me: User }) {
  const router = useRouter();
  const [username, setUsername] = useState(me.username);
  const [email, setEmail] = useState(me.email);
  const [password, setPassword] = useState("");
  const isNewEmail = email.trim().toLowerCase() !== me.email;
  const save = useProfileMutation(() => api.updateMe({ username: username.trim(), ...(isNewEmail && { email: email.trim(), current_password: password }) }));
  return (
    <FormSheet title="Name and email">
      <Field label="Name" value={username} onChangeText={setUsername} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" autoCorrect={false} />
      <Field label="Email" value={email} onChangeText={setEmail} editable={me.has_password !== false} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" error={save.error ? (emailError(save.error) ?? save.error.message) : undefined} />
      {me.has_password === false && (
        <Words kind="small" quiet>
          To change the email, choose a password first.
        </Words>
      )}
      {isNewEmail && <Field label="Current password, to confirm" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />}
      <Button title="Save" isBusy={save.isPending} isOff={!username.trim() || !email.trim() || (isNewEmail && !password)} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
  );
}
