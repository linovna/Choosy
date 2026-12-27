import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { preferences } from "@/lib/preferences";
import { t } from "@choosy/shared/i18n";
import { NUMBERS } from "@choosy/shared/sign-up";

/** What the question of `NUMBERS` is about, and its two answers. */
export function NumbersQuestion({ onAnswer, className }: { onAnswer: () => void; className?: string }) {
  const answer = (showRatings: boolean) => {
    preferences.set({ showRatings });
    onAnswer();
  };
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {/* An example says it better than a word. */}
      <ol aria-label={t("For example")} className="mb-3 flex flex-col gap-2 rounded-2xl bg-foreground/5 px-5 py-4">
        {NUMBERS.example.map(([title, rating], i) => (
          <li key={title} className="flex items-baseline gap-3.5">
            <span className="w-3 font-semibold tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{title}</span>
            <span className="font-semibold text-primary-text tabular-nums">{rating}</span>
          </li>
        ))}
      </ol>
      <Button size="lg" onClick={() => answer(true)} autoFocus>
        {t(NUMBERS.yes)}
      </Button>
      <Button size="lg" variant="secondary" onClick={() => answer(false)}>
        {t(NUMBERS.no)}
      </Button>
      <p className="mt-1 text-center text-sm text-muted-foreground">{t(NUMBERS.later)}</p>
    </div>
  );
}
