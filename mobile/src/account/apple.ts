import { isStatus } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, type SignedIn } from "@choosy/shared/api";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { askApple, hasApple, type FromApple } from "@/device/apple";
import { outbox } from "@/device/outbox";

interface UseApple {
  onEntered: (entered: SignedIn) => void;
  /** The account was just made: only its name is missing. */
  onNew: (name: string, token: string) => void;
}

/** Signs in, or creates an account: the person does not have to know which. */
export function useApple({ onEntered, onNew }: UseApple) {
  const isThere = hasApple();
  // Kept while the password is asked: Apple is not asked twice.
  const [given, setGiven] = useState<FromApple | null>(null);
  const [isAsked, setAsked] = useState(false);
  const { error, isPending, mutate, reset } = useMutation({
    mutationFn: async (password?: string) => {
      const from = password === undefined ? await askApple() : given;
      if (!from) return;
      setGiven(from);
      // The last answers of the guest go along with the others.
      await outbox.emptied();
      const entered = await api.signInWithApple({ ...from.proof, password });
      if (!entered.is_new) return onEntered(entered);
      onNew((from.name ?? "").slice(0, MAX_NAME_LENGTH).trim(), entered.access_token);
    },
  });
  return {
    isThere,
    isPending,
    error,
    /** The address of the Apple account already has an account here: its password, once. */
    needsPassword: isAsked || isStatus(error, 409),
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
