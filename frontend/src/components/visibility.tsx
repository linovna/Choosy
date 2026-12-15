import { GlobeIcon, LockIcon, UsersIcon } from "lucide-react";
import type { Visibility } from "@/lib/api";
import { cn } from "@/lib/cn";

const CHOICES = {
  private: { label: "Private", Icon: LockIcon },
  friends: { label: "Friends", Icon: UsersIcon },
  public: { label: "Public", Icon: GlobeIcon },
} satisfies Record<Visibility, unknown>;

export function VisibilitySign({ visibility, className }: { visibility: Visibility; className?: string }) {
  const { label, Icon } = CHOICES[visibility];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)} title="Who can see this playlist">
      <Icon className="size-4" aria-hidden /> {label}
    </span>
  );
}

export function VisibilityField({ value, onChange }: { value: Visibility; onChange: (value: Visibility) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Who can see it</legend>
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
