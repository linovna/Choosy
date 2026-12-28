import { api, MAX_GROUP_NAME_LENGTH, type GroupPage } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { IsOpen } from "@/groups/is-open";
import { goBack } from "@/pages/go-home";

export default function EditGroup() {
  const asked = useQuery(groupQuery(useLocalSearchParams<{ code: string }>().code));
  return asked.data ? <Form group={asked.data} /> : <Missing of={[asked]} />;
}

function Form({ group }: { group: GroupPage }) {
  const router = useRouter();
  const [name, setName] = useState(group.name);
  const [isOpen, setOpen] = useState(group.is_open);
  const save = useGroupMutation(() => api.updateGroup(group.code, { name: name.trim(), is_open: isOpen }));
  const submit = () => name.trim() && save.mutate(undefined, { onSuccess: () => goBack(router) });
  return (
    <View style={styles.sheet}>
      <View style={styles.side}>
        <Words kind="heading">{t("Edit the group")}</Words>
        <Field
          label={t("Name")}
          value={name}
          onChangeText={(text) => {
            if (save.error) save.reset();
            setName(text);
          }}
          maxLength={MAX_GROUP_NAME_LENGTH}
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          error={save.error?.message}
        />
      </View>
      <IsOpen value={isOpen} onChange={setOpen} />
      <View style={styles.side}>
        <Button title={t("Save")} isOff={!name.trim()} isBusy={save.isPending} onPress={submit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { paddingTop: 34, paddingBottom: 6, gap: 14 }, side: { paddingHorizontal: SIDE, gap: 14 } });
