import { api, session } from "@choosy/shared/api";
import { demoQuery } from "@choosy/shared/queries";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { say } from "@/design/message";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Bare, until the step of the plan about accounts: enough to work on the rest. */
export default function SignIn() {
  const { top, bottom } = useSafeAreaInsets();
  const { data: demo, error } = useQuery(demoQuery);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const opening = useMutation({
    mutationFn: (open: () => Promise<{ access_token: string }>) => open(),
    onSuccess: ({ access_token }) => session.set(access_token),
    onError: ({ message }) => say(message),
  });
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.all}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: top + 90, paddingBottom: bottom + 20 }]}>
        <Words kind="title" style={styles.title}>
          Choosy
        </Words>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={colors.quiet}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          style={styles.field}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={colors.quiet}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          style={styles.field}
        />
        <Button title="Sign in" isBusy={opening.isPending} isOff={!email || !password} onPress={() => opening.mutate(() => api.login({ email, password }))} />
        {error && <Words quiet>{error.message}</Words>}
        {demo?.test_accounts?.map((name) => <Button key={name} title={name} kind="calm" onPress={() => opening.mutate(() => api.testLogin(name))} />)}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: SIDE, gap: 12 },
  title: { fontSize: 40, lineHeight: 46, marginBottom: 20 },
  field: { height: 54, borderRadius: 18, paddingHorizontal: 18, fontSize: 17, color: colors.text, backgroundColor: colors.raised },
});
