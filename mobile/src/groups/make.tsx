import { api, MAX_GROUP_NAME_LENGTH, type Person, type Playlist } from "@choosy/shared/api";
import { chosenNames } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { StepHead } from "@/design/step-head";
import { SIDE } from "@/design/theme";
import { IsOpen } from "@/groups/is-open";
import { goBack } from "@/pages/go-home";
import { ChooseFriends, useChoice } from "@/people/choose";

interface MakeGroupProps {
  /** A ranking of mine: the first thing the group is asked to rank. */
  about?: Playlist;
  /** Chosen before: only the name is left. */
  people?: Person[];
  /** To what the sheet showed before. */
  onBack?: () => void;
}

/** A new group: its people, then its name. */
export function MakeGroup({ about, people, onBack }: MakeGroupProps) {
  const router = useRouter();
  const choice = useChoice([], people);
  const { chosen, friends } = choice;
  const [isNaming, setNaming] = useState(people !== undefined);
  const [name, setName] = useState("");
  const [isOpen, setOpen] = useState(true);
  const make = useGroupMutation(() => api.createGroup({ name: name.trim(), is_open: isOpen, playlist_id: about?.playlist_id, invite: chosen.map((p) => p.user_id) }));
  const submit = () =>
    name.trim() &&
    make.mutate(undefined, {
      onSuccess: (group) => {
        goBack(router);
        if (group) router.push({ pathname: "/group/[code]", params: { code: group.code } });
      },
    });
  if (!friends) return null;
  // Without a friend there is nobody to choose.
  const hasFriends = friends.length > 0;
  if (hasFriends && !isNaming) {
    return (
      <ChooseFriends title={t("Who is in the group?")} onBack={onBack} choice={choice}>
        <Button title={chosen.length > 0 ? t("Continue") : t("Create without inviting")} kind={chosen.length > 0 ? "main" : "calm"} onPress={() => setNaming(true)} />
      </ChooseFriends>
    );
  }
  return (
    <View style={styles.sheet}>
      <StepHead title={hasFriends ? t("Its name") : t("New group")} onBack={hasFriends && !people ? () => setNaming(false) : onBack} />
      <View style={styles.side}>
        <Field
          label={t("Name of the group")}
          isAlone
          placeholder={t("Name of the group")}
          value={name}
          onChangeText={(text) => {
            if (make.error) make.reset();
            setName(text);
          }}
          maxLength={MAX_GROUP_NAME_LENGTH}
          autoFocus
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          error={make.error?.message}
        />
      </View>
      <IsOpen value={isOpen} onChange={setOpen} />
      <View style={styles.side}>
        <Button title={chosen.length > 0 ? t("Create and invite {names}", { names: chosenNames(chosen) }) : t("Create the group")} isOff={!name.trim()} isBusy={make.isPending} onPress={submit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { paddingTop: 30, paddingBottom: 6, gap: 14 }, side: { paddingHorizontal: SIDE } });
