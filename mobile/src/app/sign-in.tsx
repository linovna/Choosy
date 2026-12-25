import { emailError, isStatus } from "@choosy/shared/account";
import { api, type SignedIn } from "@choosy/shared/api";
import { demoQuery } from "@choosy/shared/queries";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { AppleFirst, ComesAlong, LinkApple, useApple, useArrival } from "@/account/with-apple";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { outbox } from "@/device/outbox";
import { Over } from "@/pages/over";

/** Apple first, in one touch. Then both fields at once: the phone fills them together. */
export default function SignIn() {
  const router = useRouter();
  /** The link that brought here: it opens again after. */
  const { invite } = useLocalSearchParams<{ invite?: string }>();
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
    onSuccess: useArrival(invite),
  });
  const { error } = opening;
  const apple = useApple({ invite, onNew: (name) => router.replace({ pathname: "/account", params: { name } }) });
  const submit = () => opening.mutate(() => api.login({ email: email.trim(), password }));
  const edit = (change: (text: string) => void) => (text: string) => {
    if (error) opening.reset();
    change(text);
  };
  const isReady = !!email.trim() && !!password;
  if (apple.needsPassword) return <LinkApple apple={apple} />;
  return (
    <Over title="Sign in" isCard>
      <View style={styles.form}>
        <ComesAlong />
        <AppleFirst apple={apple} />
        <Field
          label="Email"
          value={email}
          onChangeText={edit(setEmail)}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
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
