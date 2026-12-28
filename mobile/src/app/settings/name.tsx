import { api, MAX_NAME_LENGTH } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { goBack } from "@/pages/go-home";

export default function EditName() {
  const router = useRouter();
  const { data: me } = useMe();
  const [name, setName] = useState(me?.username ?? "");
  const save = useProfileMutation(() => api.updateMe({ username: name.trim() }));
  return (
    <FormSheet title={t("My name")}>
      <Field label={t("Name")} value={name} onChangeText={setName} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" autoCorrect={false} autoFocus clearButtonMode="while-editing" error={save.error?.message} />
      <Button title={t("Save")} isBusy={save.isPending} isOff={!name.trim() || name.trim() === me?.username} onPress={() => save.mutate(undefined, { onSuccess: () => goBack(router) })} />
    </FormSheet>
  );
}
