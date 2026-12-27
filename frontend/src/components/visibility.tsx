import { EyeOffIcon, GlobeIcon, LockIcon, UsersIcon } from "lucide-react";
import type { Visibility } from "@choosy/shared/api";
import { cn } from "@/lib/cn";

const CHOICES = {
  public: { label: "Public", Icon: GlobeIcon },
  friends: { label: "Friends", Icon: UsersIcon },
  private: { label: "Private", Icon: LockIcon },
} satisfies Record<Visibility, unknown>;

/** On a playlist or an album that its owner keeps off their profile. */
export function HiddenSign({ iconOnly, className }: { iconOnly?: boolean; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap", className)} data-tip="Not on your profile">
      <EyeOffIcon className="mr-1 inline size-4 align-[-0.125em]" aria-hidden /> <span className={iconOnly ? "sr-only" : undefined}>Hidden</span>
    </span>
  );
}

/** Who sees the profile and everything on it. */
export function VisibilityField({ value, onChange }: { value: Visibility; onChange: (value: Visibility) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">Who can see my profile</legend>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-page/60 p-1">
        {(Object.keys(CHOICES) as Visibility[]).map((choice) => {
          const { label, Icon } = CHOICES[choice];
          return (
            <label
              key={choice}
              className="flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-checked:bg-elevated has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="visibility"
                className="sr-only"
                checked={value === choice}
                onChange={() => onChange(choice)}
              />
              <Icon className="size-4" aria-hidden /> {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
