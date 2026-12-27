import { api, MAX_GROUP_NAME_LENGTH, type GroupPage, type Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { OnOff } from "@/design/on-off";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

/** Makes a group, or changes one. `about`: a ranking of mine, for a group about this music only. */
export function GroupForm({ group, about }: { group?: GroupPage; about?: Playlist }) {
  const router = useRouter();
  const [name, setName] = useState(group?.name ?? "");
  const [isOpen, setOpen] = useState(group?.is_open ?? true);
  const save = useGroupMutation(() => {
    const wanted = { name: name.trim(), is_open: isOpen };
    return group ? api.updateGroup(group.code, wanted) : api.createGroup({ ...wanted, ...(about && { playlist_id: about.playlist_id }) });
  });
  const submit = () =>
    name.trim() &&
    save.mutate(undefined, {
      onSuccess: (saved) => {
        goBack(router);
        if (!group && saved) router.push({ pathname: "/group/[code]", params: { code: saved.code } });
      },
    });
  return (
    <View style={styles.sheet}>
      <View style={styles.side}>
        <Words kind="heading">{group ? t("Edit the group") : t("New group")}</Words>
        {!group && <Words quiet>{about ? t("Everyone ranks {title}, and your duels make one ranking.", { title: about.title }) : t("Everyone ranks on their side, and what you have in common makes one ranking.")}</Words>}
        <Field
          label={t("Name")}
          value={name}
          onChangeText={(text) => {
            if (save.error) save.reset();
            setName(text);
          }}
          maxLength={MAX_GROUP_NAME_LENGTH}
          autoFocus={!group}
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          error={save.error?.message}
        />
      </View>
      <OnOff title={t("Open to everyone")} detail={isOpen ? t("Anyone finds it and joins.") : t("Only people with the link join.")} value={isOpen} onChange={setOpen} />
      <View style={styles.side}>
        <Button title={group ? t("Save") : t("Create the group")} isOff={!name.trim()} isBusy={save.isPending} onPress={submit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { paddingTop: 34, paddingBottom: 6, gap: 14 }, side: { paddingHorizontal: SIDE, gap: 14 } });
