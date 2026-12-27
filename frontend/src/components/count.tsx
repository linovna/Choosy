import { exact, plural } from "@choosy/shared/format";

/** A counter that stays short, "1.2K duels", and gives the exact figure on hover. */
export function Count({ n, one, many }: { n: number; one: string; many?: string }) {
  const short = plural(n, one, many);
  const full = plural(n, one, many, exact);
  return short === full ? short : <span data-tip={full}>{short}</span>;
}
