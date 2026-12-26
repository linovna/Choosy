import { useEffect, useRef, type RefObject } from "react";
import type { Step } from "@/components/account-form";
import type { MascotHandle } from "@/components/mascot";
import { between } from "@/lib/motion";
import type { Gaze, Mood } from "@choosy/shared/mascot";

/** Milliseconds: the eyes peep over the edge, then climb on it. */
export const CLIMB = 1100;

const PERSON: Gaze = [0, -0.05];
/** The end of what is typed, from the left of the field to its right. */
const caret = (length: number): Gaze => [-0.7 + Math.min(1, length / 28) * 1.4, 0.72];
/** How long without typing before the eyes do something, in ms. */
const PATIENCE = 4500;

/** The eyes follow the pointer: nothing takes them away from it before it has been still for this long, in ms. */
const STILL = 2000;

/**
 * What the eyes do while someone creates an account: they follow the pointer, ask for the account, read what is typed, shut for the password with a peek now
 * and then, and are delighted at each answer. When nothing is typed for a while, they cannot wait.
 */
export function useCompany(eyes: RefObject<MascotHandle | null>) {
  const step = useRef<Step | null>("email");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const pointed = useRef(-Infinity);
  /** The first `plead`, when the window opens, waits for nothing. */
  const asked = useRef(false);

  const playIn = (ms: number, mood: Mood) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const impatient = mood === "eager" || (mood === "plead" && asked.current);
      if (impatient && performance.now() - pointed.current < STILL) return playIn(STILL, mood);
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
    const move = () => void (pointed.current = performance.now());
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      clearTimeout(timer.current);
    };
  }, [eyes]);

  return {
    onStep: (to: Step, moved: "forward" | "back") => {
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
    onRefused: () => eyes.current?.play("startle"),
    onDone: () => {
      step.current = null;
      eyes.current?.hold(PERSON, true);
      eyes.current?.play("delight");
      playIn(1900, "wink");
    },
  };
}
