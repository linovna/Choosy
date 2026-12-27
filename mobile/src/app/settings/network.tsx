import { api } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { NETWORKS } from "@choosy/shared/networks";
import { useMe, useProfileMutation } from "@choosy/shared/queries";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { FormSheet } from "@/design/form-sheet";
import { goBack } from "@/pages/go-home";

export default function EditNetwork() {
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const network = NETWORKS.find((n) => n.key === key) ?? NETWORKS[0]!;
  const { data: me } = useMe();
  const known = me?.[network.key] ?? "";
  const [name, setName] = useState(known);
  const save = useProfileMutation((handle: string) => api.updateMe({ [network.key]: handle }));
  const put = (handle: string) => save.mutate(handle, { onSuccess: () => goBack(router) });
  return (
    <FormSheet title={network.label}>
      <Field label={t("My name there, or the address of my page")} value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} autoFocus={!known} clearButtonMode="while-editing" error={save.error?.message} />
      <Button title={t("Save")} isBusy={save.isPending} isOff={name.trim() === known} onPress={() => put(name.trim())} />
      {known !== "" && <Button title={t("See {name} on {network}", { name: known, network: network.label })} kind="plain" onPress={() => void Linking.openURL(network.url(known))} />}
    </FormSheet>
  );
}
