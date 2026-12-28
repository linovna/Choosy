import { useState } from "react";
import { useSearchParams } from "react-router";

/** What is typed to search in a page: in its address too, so that Back finds it again. */
export function useTyped(name = "q") {
  const [params, setParams] = useSearchParams();
  const [typed, setTyped] = useState(params.get(name) ?? "");
  const type = (value: string) => {
    setTyped(value);
    setParams(
      (now) => {
        const next = new URLSearchParams(now);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };
  return [typed, type] as const;
}
