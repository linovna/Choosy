import { EyeOffIcon, GlobeIcon, LockIcon, UsersIcon } from "lucide-react";
import type { Visibility } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { VISIBILITIES } from "@choosy/shared/visibility";
import { cn } from "@/lib/cn";

const ICONS = { public: GlobeIcon, friends: UsersIcon, private: LockIcon } satisfies Record<Visibility, unknown>;

/** On a playlist or an album that its owner keeps off their profile. */
export function HiddenSign({ iconOnly, className }: { iconOnly?: boolean; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap", className)} data-tip={t("Not on your profile")}>
      <EyeOffIcon className="mr-1 inline size-4 align-[-0.125em]" aria-hidden /> <span className={iconOnly ? "sr-only" : undefined}>{t("Hidden")}</span>
    </span>
  );
}

/** Who sees the profile and everything on it. */
export function VisibilityField({ value, onChange }: { value: Visibility; onChange: (value: Visibility) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">{t("Who sees my page")}</legend>
      <div className="flex gap-1 rounded-full bg-page/60 sm:grid sm:grid-cols-3 p-1">
        {(Object.keys(ICONS) as Visibility[]).map((choice) => {
          const Icon = ICONS[choice];
          return (
            <label
              key={choice}
              className="flex h-9 flex-auto cursor-pointer whitespace-nowrap items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-checked:bg-elevated has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="visibility"
                className="sr-only"
                checked={value === choice}
                onChange={() => onChange(choice)}
              />
              <Icon className="size-4 max-sm:hidden" aria-hidden /> {t(VISIBILITIES[choice].name)}
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t(VISIBILITIES[value].about)}</p>
    </fieldset>
  );
}
