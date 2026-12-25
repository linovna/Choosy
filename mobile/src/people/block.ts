import { api, type Person } from "@choosy/shared/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ask } from "@/design/ask";
import { say } from "@/design/message";
import { forgetAnswer } from "@/device/answers";

/** Blocking someone, then leaving their page, which is no longer there for me. */
export function useBlock() {
  const client = useQueryClient();
  const router = useRouter();
  const { mutate, mutateAsync, isPending } = useMutation({
    mutationFn: (person: Person) => api.block(person.code),
    onSuccess: (_, person) => {
      say(`${person.username} is blocked`);
      router.dismissTo("/");
      client.removeQueries({ queryKey: ["profile", person.code] });
      forgetAnswer(["profile", person.code]);
      // They may be in any list: friends, suggestions, rankings, the map.
      void client.invalidateQueries();
    },
    onError: ({ message }) => say(message),
  });
  return {
    isPending,
    block: mutateAsync,
    ask: (person: Person, isFriend: boolean) =>
      ask(
        {
          title: `Block ${person.username}?`,
          detail: `You will no longer find each other on Choosy${isFriend ? ", and will no longer be friends" : ""}. They are not told. You can undo it in your settings.`,
          yes: "Block",
        },
        () => mutate(person),
      ),
  };
}
