import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { preferences } from "@/lib/preferences";

/** Asked once, right after the account is made. */
export const NUMBERS = "One last thing: do you like figures? Every song has a rating, and each duel moves it.";

export function NumbersQuestion({ onAnswer, className }: { onAnswer: () => void; className?: string }) {
  const answer = (showRatings: boolean) => {
    preferences.set({ showRatings });
    onAnswer();
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button size="lg" onClick={() => answer(true)} autoFocus>
        Show me the numbers
      </Button>
      <Button size="lg" variant="secondary" onClick={() => answer(false)}>
        Just the music
      </Button>
      <p className="mt-1 text-center text-sm text-muted-foreground">You can change your mind in the settings.</p>
    </div>
  );
}
