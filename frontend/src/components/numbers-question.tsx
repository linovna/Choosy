import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { preferences } from "@/lib/preferences";
import { NUMBERS } from "@choosy/shared/sign-up";

/** The two answers to the question of `NUMBERS`. */
export function NumbersQuestion({ onAnswer, className }: { onAnswer: () => void; className?: string }) {
  const answer = (showRatings: boolean) => {
    preferences.set({ showRatings });
    onAnswer();
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button size="lg" onClick={() => answer(true)} autoFocus>
        {NUMBERS.yes}
      </Button>
      <Button size="lg" variant="secondary" onClick={() => answer(false)}>
        {NUMBERS.no}
      </Button>
      <p className="mt-1 text-center text-sm text-muted-foreground">{NUMBERS.later}</p>
    </div>
  );
}
