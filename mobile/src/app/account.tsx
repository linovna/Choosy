import { createAccount, emailError, isStatus, PASSWORD_HINT, passwordProblem } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, session } from "@choosy/shared/api";
import { meQuery, playlistsQuery } from "@choosy/shared/queries";
import { NUMBERS, SIGN_UP_STEPS as STEPS, useCompany, type SignUpStep as Step } from "@choosy/shared/sign-up";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type TextInputProps } from "react-native";
import Animated, { FadeInLeft, FadeInRight, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppleFirst, LinkApple, useApple } from "@/account/with-apple";
import { Button } from "@/design/button";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { useInRoom } from "@/design/room";
import { colors, SIDE, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { showNumbers } from "@/device/numbers";
import type { EyesHandle } from "@/mascot/eyes";
import { Perched } from "@/mascot/perched";
import { goHome } from "@/pages/go-home";
import { Over } from "@/pages/over";

const QUESTIONS: Record<Step, { title: string; label: string; detail: string }> = {
  email: { title: "Create an account", label: "Your email", detail: "Keep your rankings, and compare them with your friends." },
  password: { title: "Choose a password", label: "Your password", detail: "Go ahead, nobody’s looking." },
  name: { title: "What’s your name?", label: "Your name", detail: "Your friends find you with it." },
};
const INPUTS: Record<Step, TextInputProps> = {
  email: { keyboardType: "email-address", autoCapitalize: "none", autoCorrect: false, autoComplete: "email", textContentType: "username", placeholder: "Your email", returnKeyType: "next" },
  password: { secureTextEntry: true, autoComplete: "new-password", textContentType: "newPassword", placeholder: PASSWORD_HINT, maxLength: 128, returnKeyType: "next" },
  name: { placeholder: "Your name", autoComplete: "nickname", textContentType: "nickname", autoCorrect: false, maxLength: MAX_NAME_LENGTH, returnKeyType: "done" },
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
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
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
  const { title, label, detail } = QUESTIONS[step];
  const isTaken = step === "email" && isStatus(error, 409);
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
    <Over onBack={isMade ? () => void finish() : goBack} isCard={step !== "password"} scrolled={scrolled}>
      <Animated.ScrollView onScroll={onScroll} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.page, { paddingTop: top }]}>
        <Perched eyes={eyes} />
        <View style={[styles.panel, { paddingBottom: Math.max(bottom, 16) }]}>
          {isMade ? (
            <Animated.View key="numbers" entering={FadeInRight.duration(280).easing(soft)} style={[styles.form, inRoom]}>
              <Title detail={NUMBERS.question}>Nice to meet you, {typed.name.trim()}</Title>
              <Button title={NUMBERS.yes} onPress={() => answer(true)} />
              <Button title={NUMBERS.no} kind="calm" onPress={() => answer(false)} />
              <Words kind="small" quiet style={styles.center}>
                {NUMBERS.later}
              </Words>
            </Animated.View>
          ) : (
            <Animated.View key={step} entering={(isBack ? FadeInLeft : FadeInRight).duration(280).easing(soft)} style={[styles.form, inRoom]}>
              <Title detail={detail}>{title}</Title>
              {offersApple && <AppleFirst apple={apple} />}
              {/* The phone keeps the address with the password. */}
              {step === "password" && <Field isAlone label="Your email" value={typed.email.trim()} editable={false} textContentType="username" autoComplete="username" style={styles.fixed} />}
              <Field
                {...INPUTS[step]}
                isAlone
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
                style={styles.field}
              />
              <Button title={step === "name" ? "Done" : "Continue"} kind={typed[step].trim() ? "main" : "calm"} isBusy={submit.isPending} isOff={!typed[step].trim()} onPress={() => submit.mutate()} />
              {step === "email" ? (
                <View style={!isTaken && styles.last}>
                  <Button title={isTaken ? "Sign in instead" : "I have an account"} kind={isTaken ? "calm" : "plain"} onPress={() => router.replace("/sign-in")} />
                </View>
              ) : (
                <View style={styles.dots} accessible accessibilityLabel={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}>
                  {STEPS.map((s) => (
                    <View key={s} style={[styles.dot, s === step && styles.now]} />
                  ))}
                </View>
              )}
            </Animated.View>
          )}
        </View>
      </Animated.ScrollView>
    </Over>
  );
}

function Title({ detail, children }: { detail: string; children: ReactNode }) {
  return (
    <View style={styles.title}>
      <Words kind="title" style={styles.center}>
        {children}
      </Words>
      <Words quiet style={[styles.center, styles.detail]}>
        {detail}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  /** The eyes stand on its edge. It goes down to the end of the screen, and further when one pulls. */
  panel: { flexGrow: 1, borderTopLeftRadius: 36, borderTopRightRadius: 36, borderCurve: "continuous", backgroundColor: colors.card },
  form: { flexGrow: 1, gap: 14, paddingHorizontal: SIDE + 4, paddingTop: 28 },
  title: { gap: 6, paddingBottom: 8 },
  center: { textAlign: "center" },
  /** Narrower, for its two lines to be about as long. */
  detail: { paddingHorizontal: 28 },
  /** Under the thumb, away from what one came for. */
  last: { marginTop: "auto" },
  field: { height: 56 },
  fixed: { height: 24, paddingHorizontal: 0, textAlign: "center", color: colors.text, backgroundColor: "transparent" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 7, paddingTop: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.empty },
  now: { backgroundColor: colors.text },
});
