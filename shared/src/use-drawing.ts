import { useEffect, useState } from "react";
import type { User } from "./api";
import { t } from "./i18n";
import { designOf, readDesign, writeDesign, type Design } from "./pixel-avatar";

/** Said in a bubble over the button that did it. */
interface Said {
  by: "copy" | "paste";
  text: string;
  isDone: boolean;
}

/** The drawing being made for someone, before it is saved. Its code can be copied, and another one pasted to bring a drawing back. */
export function useDrawing(user: Pick<User, "user_id" | "avatar_design">) {
  const [design, setDesign] = useState(() => designOf(user));
  const [said, setSaid] = useState<Said | null>(null);
  useEffect(() => {
    if (!said) return;
    const gone = setTimeout(() => setSaid(null), 2500);
    return () => clearTimeout(gone);
  }, [said]);
  const code = writeDesign(design);
  return {
    design,
    code,
    isChanged: code !== writeDesign(designOf(user)),
    draw: (change: Partial<Design>) => {
      setSaid(null);
      setDesign((old) => ({ ...old, ...change }));
    },
    said,
    copied: () => setSaid({ by: "copy", text: code, isDone: true }),
    /** What the clipboard holds; null when reading it was refused. */
    paste: (text: string | null) => {
      const read = readDesign(text ?? "");
      const wrong = () => t(text === null ? "Pasting was refused." : text.trim() ? "No avatar has this code." : "There is nothing to paste.");
      if (read) setDesign(read);
      setSaid({ by: "paste", text: read ? writeDesign(read) : wrong(), isDone: read !== null });
    },
  };
}
