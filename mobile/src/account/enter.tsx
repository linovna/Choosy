import { COMES_ALONG, createAccount, emailError, isStatus, LEFT_BEHIND, passwordHint, passwordProblem } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, session, type SignedIn } from "@choosy/shared/api";
import { phrase, t, type Phrase } from "@choosy/shared/i18n";
import { demoQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { NUMBERS, SIGN_UP_STEPS, useCompany, type SignUpStep } from "@choosy/shared/sign-up";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type TextInputProps } from "react-native";
import { useApple } from "@/account/apple";
import { AppleButton } from "@/account/apple-button";
import { Doorstep } from "@/account/doorstep";
import { NumbersQuestion } from "@/account/numbers";
import { Button, LittleButton } from "@/design/button";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { outbox } from "@/device/outbox";
import { enter } from "@/device/sign-out";
import type { EyesHandle } from "@/mascot/eyes";
import { goBack, goHome } from "@/pages/go-home";

/** The link that brought here, which opens again after: an invitation to compare, or a group. */
interface CameBy {
  invite?: string;
  group?: string;
}

/** `start`: Apple or the email. Then one question at a time, and `numbers` once the account is made. */
type Step = "start" | SignUpStep | "numbers";

const UNKNOWN = phrase("No account has this email.");

const LABELS: Record<SignUpStep, Phrase> = { email: phrase("Your email"), password: phrase("Your password"), name: phrase("Your name") };

/**
 * Signs in, or creates an account: `isNew` is what one comes for, and the address says which it is. The account exists once its password is
 * given, or with Apple.
 */
export function Enter({ isNew: comesForNew, ...cameBy }: { isNew: boolean } & CameBy) {
  const router = useRouter();
  const client = useQueryClient();
  const [cameForNew, setCameForNew] = useState(comesForNew);
  const [isNew, setNew] = useState(comesForNew);
  const [step, setStep] = useState<Step>("start");
  const [isBack, setBack] = useState(false);
  const [typed, setTyped] = useState<Record<SignUpStep, string>>({ email: "", password: "", name: "" });
  const eyes = useRef<EyesHandle>(null);
  const company = useCompany(eyes);
  const comesAlong = useComesAlong();
  const { data: demo } = useQuery(demoQuery);
  useEffect(() => api.wake(), []);

  const go = (to: Step, moved: "forward" | "back" = "forward") => {
    setBack(moved === "back");
    setStep(to);
    if (to === "numbers") company.onDone();
    else company.onStep(to === "start" ? "email" : to, moved);
  };
  const arrive = ({ access_token, guest_came_along }: SignedIn) => {
    enter(access_token);
    if (guest_came_along === false) say(t(LEFT_BEHIND));
    goHome(router);
    follow();
  };
  /** Opens the link again. False without one. */
  const follow = () => {
    if (cameBy.invite) router.push({ pathname: "/i/[token]", params: { token: cameBy.invite } });
    else if (cameBy.group) router.push({ pathname: "/group/[code]", params: { code: cameBy.group } });
    else return false;
    return true;
  };
  /**
   * Of the account just made, for someone who was nobody here: with a session, the pages of the app take the place of those before it, this one
   * included. So it only opens at the end, whichever way one leaves.
   */
  const token = useRef<string | null>(null);
  const isMade = (made: string) => {
    if (session.get() === null) token.current = made;
    else {
      // At once: the token of the guest is worth nothing any more. And no longer a guest, even for whoever leaves without a name.
      session.set(made);
      void client.invalidateQueries({ queryKey: meQuery.queryKey });
    }
    go("name");
  };
  useEffect(
    () => () => {
      if (token.current !== null) enter(token.current);
    },
    [],
  );
  const finish = async () => {
    if (token.current !== null) {
      enter(token.current);
      token.current = null;
      goHome(router);
      if (!follow()) router.push("/your-music");
      return;
    }
    const playlists = await client.ensureQueryData(playlistsQuery).catch(() => []);
    // What was ranked before is there, and one goes on from where one was.
    if (playlists.length > 0) {
      say(t("Your account is ready"));
      return goBack(router);
    }
    goHome(router);
    router.push("/your-music");
  };

  const apple = useApple({
    onEntered: arrive,
    onNew: (name, made) => {
      setNew(true);
      setTyped((all) => ({ ...all, name }));
      isMade(made);
    },
  });
  const signIn = useMutation({
    mutationFn: async (open: () => Promise<SignedIn>) => {
      // The last answers of the guest go along with the others.
      await outbox.emptied();
      return open();
    },
    onSuccess: arrive,
    onError: company.onRefused,
  });
  const next = useMutation({
    mutationFn: async () => {
      if (step === "email") {
        const isKnown = await api.checkEmail(typed.email.trim()).then(
          () => false,
          (error: Error) => {
            if (isStatus(error, 409)) return true;
            throw error;
          },
        );
        // Whoever comes to sign in mistyped it, more often than not: they say so before anything is created.
        if (!isKnown && !isNew) throw new Error(t(UNKNOWN));
        setNew(!isKnown);
        return go("password");
      }
      if (step === "password") {
        const problem = passwordProblem(typed.password);
        if (problem) throw new Error(problem);
        const isGuest = session.get() !== null && (await client.ensureQueryData(meQuery)).is_guest;
        return isMade(await createAccount(typed, isGuest));
      }
      const me = await api.chooseName(typed.name.trim(), token.current ?? session.get()!);
      if (token.current === null) {
        client.setQueryData(meQuery.queryKey, me);
        void client.invalidateQueries();
      }
      go("numbers");
    },
    onError: company.onRefused,
  });

  const isLinking = apple.needsPassword;
  const isKnown = step === "password" && !isNew;
  // An address that is known at the first question, or that Apple gave.
  const isWelcomed = isLinking || (isKnown && cameForNew);
  const isBusy = next.isPending || signIn.isPending || apple.isPending;
  const error = isLinking ? (isStatus(apple.error, 409) ? null : apple.error) : (next.error ?? signIn.error);
  const isUnknown = next.error?.message === t(UNKNOWN);
  const forget = () => {
    next.reset();
    signIn.reset();
    if (isLinking && error) apple.reset();
  };
  /** From one to the other: what one has, or has not yet. */
  const turn = () => {
    apple.reset();
    forget();
    setBack(!isNew);
    setCameForNew(!isNew);
    setNew(!isNew);
  };
  const submit = () => {
    if (isLinking) apple.link(typed.password);
    else if (isKnown) signIn.mutate(() => api.login({ email: typed.email.trim(), password: typed.password }));
    else next.mutate();
  };
  const leave = () => {
    forget();
    if (isLinking) {
      setTyped((all) => ({ ...all, password: "" }));
      apple.leave();
    } else if (step === "email") {
      setNew(cameForNew);
      go("start", "back");
    } else if (step === "password") {
      setNew(cameForNew);
      go("email", "back");
    }
    // Nothing is made yet: back to where one was.
    else if (step === "start") goBack(router);
    // At the name too, the account is there: the settings can give what is missing.
    else void finish();
  };
  const [reason, setReason] = useState("");
  if (isStatus(apple.error, 409) && apple.error!.message !== reason) setReason(apple.error!.message);

  const words: Record<Step, [title: string, detail: string]> = {
    start: isNew ? [t("Create an account"), t("Keep your rankings, and compare them with your friends.")] : [t("Welcome back"), comesAlong ? t(COMES_ALONG) : t("Your rankings are waiting for you.")],
    email: [t("What’s your email?"), t(isNew ? "You sign in with it. Nobody else sees it." : "The email of your account.")],
    password: isWelcomed
      ? [t("Welcome back"), isLinking ? t("{reason}. Type its password once: after that, Apple is enough.", { reason }) : t("This email already has an account.")]
      : [t(isNew ? "Choose a password" : "Your password"), t("Go ahead, nobody’s looking.")],
    name: [t("What’s your name?"), t("Your friends find you with it.")],
    numbers: [t("Nice to meet you, {name}", { name: typed.name.trim() }), t(NUMBERS.question)],
  };
  const [title, detail] = words[isLinking ? "password" : step];
  const asked: SignUpStep | null = isLinking ? "password" : step === "start" || step === "numbers" ? null : step;
  const inputs: Record<SignUpStep, TextInputProps> = {
    email: { keyboardType: "email-address", autoCapitalize: "none", autoCorrect: false, autoComplete: isNew ? "email" : "username", textContentType: "username", placeholder: t("you@example.com"), returnKeyType: "next" },
    password: {
      secureTextEntry: true,
      maxLength: 128,
      ...(isNew && !isLinking
        ? { autoComplete: "new-password", textContentType: "newPassword", placeholder: passwordHint(), returnKeyType: "next" }
        : { autoComplete: "current-password", textContentType: "password", placeholder: t("Password"), returnKeyType: "go" }),
    },
    name: { placeholder: t("Your name"), autoComplete: "nickname", textContentType: "nickname", autoCorrect: false, maxLength: MAX_NAME_LENGTH, returnKeyType: "done" },
  };

  return (
    <Doorstep eyes={eyes} step={isLinking ? "linking" : step === "start" && isNew ? "start-new" : step} title={title} detail={detail} isBack={isBack} onBack={leave} isFirst={!isLinking && step !== "email" && step !== "password"}>
      {asked === null ? (
        step === "numbers" ? (
          <NumbersQuestion onAnswer={() => void finish()} />
        ) : (
          <>
            {apple.isThere && <AppleButton isBusy={apple.isPending} onPress={apple.start} />}
            <Button title={t("Continue with email")} kind={apple.isThere ? "calm" : "main"} isOff={isBusy} onPress={() => go("email")} />
            {(apple.error ?? signIn.error) && <Words style={styles.error}>{(apple.error ?? signIn.error)!.message}</Words>}
            <Button title={t(isNew ? "I have an account" : "Create an account")} kind="plain" onPress={turn} />
            {!isNew && demo?.test_accounts && (
              <View style={styles.tests}>
                {demo.test_accounts.map((name) => (
                  <LittleButton key={name} title={name} kind="calm" onPress={() => signIn.mutate(() => api.testLogin(name))} />
                ))}
              </View>
            )}
          </>
        )
      ) : (
        <>
          {/* The phone keeps the address with the password. */}
          {step === "password" && <Field isAlone label={t("Your email")} value={typed.email.trim()} editable={false} textContentType="username" autoComplete="username" style={styles.fixed} />}
          <Field
            {...inputs[asked]}
            isAlone
            label={t(LABELS[asked])}
            value={typed[asked]}
            autoFocus
            submitBehavior="submit"
            onChangeText={(text) => {
              // Rather than a field that closes: the keyboard would leave with it.
              if (isBusy) return;
              if (error) forget();
              setTyped((all) => ({ ...all, [asked]: text }));
              company.onType(text.length);
            }}
            onSubmitEditing={() => typed[asked].trim() && !isBusy && submit()}
            error={error ? (isKnown && isStatus(error, 401) ? t("Wrong password.") : ((asked === "email" ? emailError(error) : null) ?? error.message)) : undefined}
            style={styles.field}
          />
          <Button title={t(asked === "name" ? "Done" : isLinking || isKnown ? "Sign in" : "Continue")} kind={typed[asked].trim() ? "main" : "calm"} isBusy={isBusy} isOff={!typed[asked].trim()} onPress={submit} />
          {isUnknown && (
            <Button
              title={t("Create an account with it")}
              kind="plain"
              onPress={() => {
                forget();
                setNew(true);
                go("password");
              }}
            />
          )}
          {isNew && !isLinking && (
            <View style={styles.dots} accessible accessibilityLabel={t("Step {step} of {all}", { step: SIGN_UP_STEPS.indexOf(asked) + 1, all: SIGN_UP_STEPS.length })}>
              {SIGN_UP_STEPS.map((s) => (
                <View key={s} style={[styles.dot, s === asked && styles.now]} />
              ))}
            </View>
          )}
        </>
      )}
    </Doorstep>
  );
}

/** Whether a guest has something that an account would keep. */
function useComesAlong() {
  const { data: me } = useMe();
  const { data: playlists } = useQuery({ ...playlistsQuery, enabled: me !== undefined });
  return !!me?.is_guest && !!playlists?.some((p) => p.nb_comparisons > 0);
}

const styles = StyleSheet.create({
  error: { color: colors.danger, textAlign: "center" },
  field: { height: 56 },
  fixed: { height: 24, marginBottom: 2, paddingHorizontal: 0, textAlign: "center", color: colors.text, backgroundColor: "transparent" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 7, paddingTop: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.empty },
  now: { backgroundColor: colors.text },
  tests: { flexDirection: "row", justifyContent: "center", gap: 10 },
});
