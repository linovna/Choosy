import type { Story } from "@choosy/shared/story";
import { useRouter } from "expo-router";

interface Shown {
  /** What can be drawn from what one was looking at, to choose from. */
  stories: Story[];
  /** Where the image invites to: its link is copied along, as an image cannot be pressed. A number: the ranking whose invitation it is. */
  leadsTo: string | number;
}

/** A story is more than an address can hold: the screen finds it here. */
let shown: Shown | null = null;
export const storyShown = () => shown;

export function useShowStory(): (stories: Story[], leadsTo: Shown["leadsTo"]) => void {
  const router = useRouter();
  return (stories, leadsTo) => {
    shown = { stories, leadsTo };
    router.push("/story");
  };
}
