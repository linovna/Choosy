import type { Person } from "@choosy/shared/api";
import { normalize } from "@choosy/shared/format";

/** "/u/lea-martin-7k2pr4xt". The code alone says who it is: names change, and several people may have the same. */
export function profilePath({ username, code }: Pick<Person, "username" | "code">): string {
  const name = normalize(username).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `/u/${name ? `${name}-` : ""}${code}`;
}

export const codeIn = (address: string) => address.slice(address.lastIndexOf("-") + 1);
