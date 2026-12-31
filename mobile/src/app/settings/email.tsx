import { emailError, isHiddenByApple } from "@choosy/shared/account";
import { api, type User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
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
    <FormSheet title={t("My email")}>
      <Relay email={me.email} />
      <Words quiet>{t("To change it, choose a password first: it confirms that it is you.")}</Words>
      <Button title={t("Choose a password // in the settings")} onPress={() => router.replace("/settings/password")} />
    </FormSheet>
  );
}

/** What such an address is, since nobody chose it. */
const Relay = ({ email }: { email: string }) => isHiddenByApple(email) && <Words quiet>{t("Apple made this address to hide yours: {email}. It leads to your own.", { email })}</Words>;

/** The password is only asked for once the email is another one. */
function Another({ me }: { me: User }) {
  const router = useRouter();
  const [email, setEmail] = useState(me.email);
  const [password, setPassword] = useState("");
  const isNew = email.trim().toLowerCase() !== me.email;
  const save = useProfileMutation(() => api.updateMe({ email: email.trim(), current_password: password }));
  return (
    <FormSheet title={t("My email")}>
      <Relay email={me.email} />
      <Field label={t("Email")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" autoFocus clearButtonMode="while-editing" error={save.error ? (emailError(save.error) ?? save.error.message) : undefined} />
      {isNew && <Field label={t("Current password, to confirm")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />}
      <Button title={t("Save")} isBusy={save.isPending} isOff={!isNew || !email.trim() || !password} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
  );
}
