import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { chooseLanguage } from "@/lib/language";
import { LANGUAGES, t, useLanguage, type Language } from "@choosy/shared/i18n";

const NAMES = Object.entries(LANGUAGES) as [Language, string][];
const choose = (language: Language) => void chooseLanguage(language).catch(() => toast.error(t("The language could not be changed. Try again.")));

/** In the settings. */
export function LanguageField() {
  const spoken = useLanguage();
  return (
    <div role="radiogroup" aria-label={t("Language")} className="grid grid-cols-2 gap-1 rounded-full bg-page/60 p-1">
      {NAMES.map(([language, name]) => (
        <label
          key={language}
          lang={language}
          className="flex h-9 cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-checked:bg-elevated has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
        >
          <input type="radio" name="language" className="sr-only" checked={language === spoken} onChange={() => choose(language)} />
          {name}
        </label>
      ))}
    </div>
  );
}

/** For a visitor, who has no settings: as quiet as the links at the end of a page. */
export function LanguageLinks({ className }: { className?: string }) {
  const spoken = useLanguage();
  return (
    <div role="group" aria-label={t("Language")} className={cn("flex justify-center text-xs", className)}>
      {NAMES.map(([language, name]) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={language === spoken}
          onClick={() => choose(language)}
          className={cn("-my-2 cursor-pointer rounded-sm px-2 py-2 underline-offset-4 transition-colors hover:text-foreground hover:underline", language === spoken ? "text-foreground" : "text-muted-foreground")}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
