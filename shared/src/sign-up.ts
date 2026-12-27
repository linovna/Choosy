import { useEffect, useRef, type RefObject } from "react";
import { phrase } from "./i18n";
import type { Gaze, Mood } from "./mascot";

export type SignUpStep = "email" | "password" | "name";
export const SIGN_UP_STEPS: SignUpStep[] = ["email", "password", "name"];

/** Asked once, right after the account is made. */
export const NUMBERS = {
  question: phrase("Do you want to see the rating of each song in your rankings?"),
  /** What it looks like: titles, best first, with their ratings. */
  example: [
    ["Billie Jean", 1124], // not shown
    ["Beat It", 1087], // not shown
    ["Thriller", 1012], // not shown
  ] as const,
  yes: phrase("Show the ratings"),
  no: phrase("Just the order"),
  later: phrase("You can change this in the settings."),
};

/** What directs the eyes, on the site and in the app. */
interface Directed {
  play: (mood: Mood) => unknown;
  hold: (gaze: Gaze | null, now?: boolean) => unknown;
  shut: (closed: boolean) => unknown;
}

/** Milliseconds: the eyes peep over the edge, then climb on it. */
export const CLIMB = 1100;

const PERSON: Gaze = [0, -0.05];
/** The end of what is typed, from the left of the field to its right. */
const caret = (length: number): Gaze => [-0.7 + Math.min(1, length / 28) * 1.4, 0.72];
/** How long without typing before the eyes do something, in ms. */
const PATIENCE = 4500;
/** The eyes follow the pointer: nothing takes them away from it before it has been still for this long, in ms. */
const STILL = 2000;
const between = (least: number, most: number) => least + Math.random() * (most - least);

/**
 * What the eyes do while someone creates an account: they ask for it, read what is typed, shut for the password with a peek now
 * and then, and are delighted at each answer. When nothing is typed for a while, they cannot wait.
 */
export function useCompany(eyes: RefObject<Directed | null>) {
  const step = useRef<SignUpStep | null>("email");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pointed = useRef(-Infinity);
  /** The first `plead`, when they arrive, waits for nothing. */
  const asked = useRef(false);

  const playIn = (ms: number, mood: Mood) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const impatient = mood === "eager" || (mood === "plead" && asked.current);
      if (impatient && Date.now() - pointed.current < STILL) return playIn(STILL, mood);
      asked.current = true;
      eyes.current?.play(mood);
      if (step.current === "password") playIn(between(5000, 9000), "peek");
      else if (step.current) playIn(between(7000, 11000), mood === "eager" ? "plead" : "eager");
    }, ms);
  };
  const start = useRef(playIn);

  useEffect(() => {
    eyes.current?.hold(PERSON);
    start.current(CLIMB + 250, "plead");
    return () => clearTimeout(timer.current);
  }, [eyes]);

  return {
    /** The pointer moved. */
    onPoint: () => void (pointed.current = Date.now()),
    onStep: (to: SignUpStep, moved: "forward" | "back") => {
      step.current = to;
      eyes.current?.shut(to === "password");
      eyes.current?.hold(to === "password" ? caret(0) : PERSON, true);
      if (moved === "forward") eyes.current?.play("delight");
      playIn(PATIENCE, to === "password" ? "peek" : "eager");
    },
    onType: (length: number) => {
      eyes.current?.hold(caret(length), true);
      playIn(PATIENCE, step.current === "password" ? "peek" : "eager");
    },
    onRefused: () => void eyes.current?.play("startle"),
    onDone: () => {
      step.current = null;
      eyes.current?.hold(PERSON, true);
      eyes.current?.play("delight");
      playIn(1900, "wink");
    },
  };
}
