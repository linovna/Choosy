import type { Version } from "@choosy/shared/versions";
import { useRouter } from "expo-router";

interface Listed {
  versions: Version[];
  shown: Version["key"];
  onShow: (version: Version) => void;
  onInvite?: () => void;
}

/** What the sheet lists is more than an address can hold: it finds it here. */
let listed: Listed | null = null;
export const whoseListed = () => listed;

export function useListWhose(): (what: Listed) => void {
  const router = useRouter();
  return (what) => {
    listed = what;
    router.push("/ranking/whose");
  };
}
