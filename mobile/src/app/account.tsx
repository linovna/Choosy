import { createAccount, emailError, isStatus, PASSWORD_HINT, passwordProblem } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, session } from "@choosy/shared/api";
import { meQuery, playlistsQuery } from "@choosy/shared/queries";
import { NUMBERS, SIGN_UP_STEPS as STEPS, useCompany, type SignUpStep as Step } from "@choosy/shared/sign-up";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputProps } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { AppleFirst, LinkApple, useApple } from "@/account/with-apple";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { colors, SIDE, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { showNumbers } from "@/device/numbers";
import type { EyesHandle } from "@/mascot/eyes";
import { Perched } from "@/mascot/perched";
import { goHome } from "@/pages/go-home";
import { Over } from "@/pages/over";

const QUESTIONS: Record<Step, { title: string; label: string; detail?: string }> = {
  email: { title: "What’s your email?", label: "Your email" },
  password: { title: "Choose a password", label: "Your password", detail: "Go ahead, nobody’s looking." },
  name: { title: "What’s your name?", label: "Your name", detail: "Your friends find you with it." },
};
const INPUTS: Record<Step, TextInputProps> = {
  email: { keyboardType: "email-address", autoCapitalize: "none", autoCorrect: false, autoComplete: "email", textContentType: "username", placeholder: "you@example.com", returnKeyType: "next" },
  password: { secureTextEntry: true, autoComplete: "new-password", textContentType: "newPassword", placeholder: PASSWORD_HINT, maxLength: 128, returnKeyType: "next" },
  name: { autoComplete: "nickname", textContentType: "nickname", autoCorrect: false, maxLength: MAX_NAME_LENGTH, returnKeyType: "done" },
};

/** Apple first, which leaves only the name. Otherwise one question at a time. The account exists once the password is given: an address already taken is known at the first one. */
export default function Account() {
  const router = useRouter();
  const client = useQueryClient();
  /** The account was just made with Apple, from the screen to sign in: the name that Apple gave, or nothing. */
  const { name } = useLocalSearchParams<{ name?: string }>();
  const [step, setStep] = useState<Step>(name === undefined ? "email" : "name");
  const [isBack, setBack] = useState(false);
  const [typed, setTyped] = useState<Record<Step, string>>({ email: "", password: "", name: name ?? "" });
  /** The account is made, and has its name: one last question. */
  const [isMade, setMade] = useState(false);
  const eyes = useRef<EyesHandle>(null);
  const company = useCompany(eyes);
  const go = (to: Step) => {
    const goesBack = STEPS.indexOf(to) < STEPS.indexOf(step);
    setBack(goesBack);
    setStep(to);
    company.onStep(to, goesBack ? "back" : "forward");
  };
  const finish = async () => {
    const playlists = await client.ensureQueryData(playlistsQuery).catch(() => []);
    // What was ranked before is there, and one goes on from where one was.
    if (playlists.length > 0) {
      say("Your account is ready");
      return router.back();
    }
    goHome(router);
    router.push("/by-heart");
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (step === "email") {
        await api.checkEmail(typed.email.trim());
        return go("password");
      }
      if (step === "password") {
        const problem = passwordProblem(typed.password);
        if (problem) throw new Error(problem);
        const isGuest = session.get() !== null && (await client.ensureQueryData(meQuery)).is_guest;
        // At once: the token of the guest is worth nothing any more.
        session.set(await createAccount(typed, isGuest));
        // No longer a guest, even for whoever leaves without a name.
        void client.invalidateQueries({ queryKey: meQuery.queryKey });
        return go("name");
      }
      if (!typed.name.trim()) throw new Error("Type a name.");
      client.setQueryData(meQuery.queryKey, await api.chooseName(typed.name.trim(), session.get()!));
      void client.invalidateQueries();
      setMade(true);
      company.onDone();
    },
    onError: (error) => {
      // Checked at the first step, but someone may have taken it since.
      if (step === "password" && emailError(error)) go("email");
      company.onRefused();
    },
  });
  const { error } = submit;
  const apple = useApple({
    onNew: (given) => {
      setTyped((all) => ({ ...all, name: given }));
      go("name");
    },
  });
  const offersApple = step === "email" && apple.isThere;
  const { title, label, detail } = offersApple ? { ...QUESTIONS.email, title: "Create an account" } : QUESTIONS[step];
  const goBack = () => {
    submit.reset();
    if (step === "password") go("email");
    // The account is there: only its name is missing, which the settings can give.
    else router.back();
  };
  if (apple.needsPassword) return <LinkApple apple={apple} />;
  const answer = (likesNumbers: boolean) => {
    showNumbers(likesNumbers);
    void finish();
  };
  return (
    <Over onBack={isMade ? () => void finish() : goBack} isCard={step !== "password"}>
      <Perched eyes={eyes} height={64} />
      <View style={styles.panel}>
      {isMade ? (
        <Animated.View key="numbers" entering={FadeInRight.duration(280).easing(soft)} style={styles.form}>
          <Words kind="title" style={styles.title}>
            Nice to meet you, {typed.name.trim()}
          </Words>
          <Words quiet>{NUMBERS.question}</Words>
          <Button title={NUMBERS.yes} onPress={() => answer(true)} />
          <Button title={NUMBERS.no} kind="calm" onPress={() => answer(false)} />
          <Words kind="small" quiet style={styles.later}>
            {NUMBERS.later}
          </Words>
        </Animated.View>
      ) : (
      <Animated.View key={step} entering={(isBack ? FadeInLeft : FadeInRight).duration(280).easing(soft)} style={styles.form}>
        <Words kind="title" style={styles.title}>
          {title}
        </Words>
        {detail && <Words quiet>{detail}</Words>}
        {offersApple && <AppleFirst apple={apple} />}
        {/* The phone keeps the address with the password. */}
        {step === "password" && <Field label="For" value={typed.email.trim()} editable={false} textContentType="username" autoComplete="username" style={styles.fixed} />}
        <Field
          {...INPUTS[step]}
          label={label}
          value={typed[step]}
          autoFocus={!offersApple}
          submitBehavior="submit"
          editable={!submit.isPending}
          onChangeText={(text) => {
            if (error) submit.reset();
            setTyped((all) => ({ ...all, [step]: text }));
            company.onType(text.length);
          }}
          onSubmitEditing={() => typed[step] && submit.mutate()}
          error={error ? ((step === "email" ? emailError(error) : null) ?? error.message) : undefined}
        />
        <Button title={step === "name" ? "Done" : "Continue"} isBusy={submit.isPending} isOff={!typed[step].trim()} onPress={() => submit.mutate()} />
        {step === "email" && isStatus(error, 409) && <Button title="Sign in instead" kind="calm" onPress={() => router.replace("/sign-in")} />}
      </Animated.View>
      )}
      </View>
      {!isMade && <View style={styles.dots} accessible accessibilityLabel={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}>
        {STEPS.map((s) => (
          <View key={s} style={[styles.dot, s === step && styles.now]} />
        ))}
      </View>}
    </Over>
  );
}

const styles = StyleSheet.create({
  /** The eyes stand on it. */
  panel: { marginHorizontal: 12, borderRadius: 28, backgroundColor: colors.card },
  form: { gap: 14, padding: SIDE, paddingTop: 24 },
  title: { fontSize: 30, lineHeight: 34 },
  later: { textAlign: "center" },
  fixed: { color: colors.quiet, backgroundColor: "transparent", paddingHorizontal: 0, height: 28 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 7, paddingTop: 22 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.empty },
  now: { backgroundColor: colors.text },
});
