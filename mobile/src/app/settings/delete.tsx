import { api } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { say } from "@/design/message";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { askApple } from "@/device/apple";
import { signOut } from "@/device/sign-out";

export default function DeleteAccount() {
  const { data: me } = useMe();
  return me ? <Confirm withApple={me.has_password === false} /> : null;
}

/** By the password, or by Apple for an account without one. */
function Confirm({ withApple }: { withApple: boolean }) {
  const [password, setPassword] = useState("");
  const remove = useMutation({
    mutationFn: async () => {
      if (!withApple) await api.deleteAccount({ current_password: password });
      else {
        const given = await askApple();
        if (!given) return;
        await api.deleteAccount({ apple: given.proof });
      }
      signOut();
      say(t("Account deleted"));
    },
  });
  return (
    <FormSheet title={t("Delete my account?")}>
      <Words quiet>{t("Your rankings, playlists and friends are erased for good. The playlists you share disappear for the others too.")}</Words>
      {withApple ? (
        <>
          <Words quiet>{t("Apple asks you to confirm that it is you.")}</Words>
          {remove.error && <Words style={{ color: colors.danger }}>{remove.error.message}</Words>}
        </>
      ) : (
        <Field label={t("Current password")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoFocus error={remove.error?.message} />
      )}
      <Button title={t("Delete for good")} kind="danger" isBusy={remove.isPending} isOff={!withApple && !password} onPress={() => remove.mutate()} />
    </FormSheet>
  );
}
