import { COMES_ALONG, isStatus, LEFT_BEHIND } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, session, type SignedIn } from "@choosy/shared/api";
import { meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from "expo-apple-authentication";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { askApple, useHasApple, type FromApple } from "@/device/apple";
import { outbox } from "@/device/outbox";
import { enter } from "@/device/sign-out";
import { goHome } from "@/pages/go-home";
import { Over } from "@/pages/over";

/** The link that brought to the screen to sign in, which opens again after: an invitation to compare, or a group. */
export interface CameBy {
  invite?: string;
  group?: string;
}

/** What follows once an account that existed is open. */
export function useArrival({ invite, group }: CameBy) {
  const router = useRouter();
  return ({ access_token, guest_came_along }: SignedIn) => {
    enter(access_token);
    if (guest_came_along === false) say(LEFT_BEHIND);
    goHome(router);
    if (invite) router.push({ pathname: "/i/[token]", params: { token: invite } });
    if (group) router.push({ pathname: "/group/[code]", params: { code: group } });
  };
}

/** Signs in, or creates an account: the person does not have to know which. `onNew`: the account is there, only its name is missing. */
export function useApple({ onNew, ...cameBy }: { onNew: (name: string) => void } & CameBy) {
  const isThere = useHasApple();
  const client = useQueryClient();
  const arrive = useArrival(cameBy);
  // Kept while the password is asked: Apple is not asked twice.
  const [given, setGiven] = useState<FromApple | null>(null);
  const opening = useMutation({
    mutationFn: async (password?: string) => {
      const from = password === undefined ? await askApple() : given;
      if (!from) return;
      setGiven(from);
      // The last answers of the guest go along with the others.
      await outbox.emptied();
      const entered = await api.signInWithApple({ ...from.proof, password });
      if (!entered.is_new) return arrive(entered);
      session.set(entered.access_token);
      // No longer a guest, even for whoever leaves without a name.
      void client.invalidateQueries({ queryKey: meQuery.queryKey });
      onNew((from.name ?? "").slice(0, MAX_NAME_LENGTH).trim());
    },
  });
  const [isAsked, setAsked] = useState(false);
  const { error, isPending, mutate, reset } = opening;
  const needsPassword = isAsked || isStatus(error, 409);
  return {
    isThere,
    isPending,
    error,
    needsPassword,
    start: () => mutate(undefined),
    link: (password: string) => {
      setAsked(true);
      mutate(password);
    },
    reset,
    leave: () => {
      setAsked(false);
      reset();
    },
  };
}

type Apple = ReturnType<typeof useApple>;

/** The button that Apple draws, then the way to the email. Nothing on a phone without it. */
export function AppleFirst({ apple }: { apple: Apple }) {
  if (!apple.isThere) return null;
  return (
    <>
      {apple.isPending ? (
        <Button title="Continue with Apple" kind="white" isBusy onPress={apple.start} />
      ) : (
        <AppleAuthenticationButton buttonType={AppleAuthenticationButtonType.CONTINUE} buttonStyle={AppleAuthenticationButtonStyle.WHITE} cornerRadius={28} style={styles.button} onPress={apple.start} />
      )}
      {apple.error && <Words style={styles.error}>{apple.error.message}</Words>}
      <View style={styles.or}>
        <View style={styles.line} />
        <Words kind="small" quiet>
          or with your email
        </Words>
        <View style={styles.line} />
      </View>
    </>
  );
}

/** The address of the Apple account already has an account here: its password, once. */
export function LinkApple({ apple }: { apple: Apple }) {
  const [password, setPassword] = useState("");
  // What said that a password is needed: it goes away once one is tried.
  const [reason] = useState(apple.error?.message);
  const isWrong = apple.error && !isStatus(apple.error, 409);
  const submit = () => apple.link(password);
  return (
    <Over title="Welcome back" onBack={apple.leave}>
      <View style={styles.form}>
        <Words quiet>{reason}. Type its password once: after that, Apple is enough.</Words>
        <Field
          label="Password"
          value={password}
          onChangeText={(text) => {
            if (isWrong) apple.reset();
            setPassword(text);
          }}
          secureTextEntry
          maxLength={128}
          autoFocus
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => password && submit()}
          error={isWrong ? apple.error?.message : undefined}
        />
        <Button title="Sign in" isBusy={apple.isPending} isOff={!password} onPress={submit} />
      </View>
    </Over>
  );
}

/** To a guest who signs in: nothing is lost. */
export function ComesAlong() {
  const { data: me } = useMe();
  const { data: playlists } = useQuery({ ...playlistsQuery, enabled: me !== undefined });
  if (!me?.is_guest || !playlists?.some((p) => p.nb_comparisons > 0)) return null;
  return <Words quiet>{COMES_ALONG}</Words>;
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingHorizontal: SIDE, paddingBottom: 24 },
  button: { height: 56 },
  or: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.empty },
  error: { color: colors.danger, textAlign: "center" },
});
