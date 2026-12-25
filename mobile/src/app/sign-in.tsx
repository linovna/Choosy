import { COMES_ALONG, emailError, isStatus, LEFT_BEHIND } from "@choosy/shared/account";
import { api, type SignedIn } from "@choosy/shared/api";
import { demoQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { outbox } from "@/device/outbox";
import { enter } from "@/device/sign-out";
import { goHome } from "@/pages/go-home";
import { Over } from "@/pages/over";

/** Both fields at once: the phone fills them together. */
export default function SignIn() {
  const router = useRouter();
  /** The link that brought here: it opens again after. */
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const { data: me } = useMe();
  const { data: playlists } = useQuery({ ...playlistsQuery, enabled: me !== undefined });
  const { data: demo } = useQuery(demoQuery);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const second = useRef<TextInputInstance>(null);
  const opening = useMutation({
    mutationFn: async (open: () => Promise<SignedIn>) => {
      // The last answers of the guest go along with the others.
      await outbox.emptied();
      return open();
    },
    onSuccess: ({ access_token, guest_came_along }) => {
      enter(access_token);
      if (guest_came_along === false) say(LEFT_BEHIND);
      goHome(router);
      if (invite) router.push({ pathname: "/i/[token]", params: { token: invite } });
    },
  });
  const { error } = opening;
  const comesAlong = me?.is_guest && playlists?.some((p) => p.nb_comparisons > 0);
  const submit = () => opening.mutate(() => api.login({ email: email.trim(), password }));
  const edit = (change: (text: string) => void) => (text: string) => {
    if (error) opening.reset();
    change(text);
  };
  const isReady = !!email.trim() && !!password;
  return (
    <Over title="Sign in" isCard>
      <View style={styles.form}>
        <Field
          label="Email"
          value={email}
          onChangeText={edit(setEmail)}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          autoFocus
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => second.current?.focus()}
          error={isStatus(error, 422) ? (emailError(error) ?? undefined) : undefined}
        />
        <Field
          ref={second}
          label="Password"
          value={password}
          onChangeText={edit(setPassword)}
          secureTextEntry
          maxLength={128}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => isReady && submit()}
          error={isStatus(error, 401) ? "Wrong email or password." : isStatus(error, 422) ? undefined : error?.message}
        />
        {comesAlong && <Words quiet>{COMES_ALONG}</Words>}
        <Button title="Sign in" isBusy={opening.isPending} isOff={!isReady} onPress={submit} />
        <Button title="Create an account" kind="plain" onPress={() => router.replace("/account")} />
      </View>
      {demo?.test_accounts && (
        <View style={styles.form}>
          <Words kind="small" quiet>
            This server is in test mode
          </Words>
          {demo.test_accounts.map((name) => (
            <Button key={name} title={name} kind="calm" onPress={() => opening.mutate(() => api.testLogin(name))} />
          ))}
        </View>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({ form: { gap: 14, paddingHorizontal: SIDE, paddingBottom: 24 } });
