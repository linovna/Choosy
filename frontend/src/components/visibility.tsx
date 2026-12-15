import { GlobeIcon, LockIcon, UsersIcon } from "lucide-react";
import type { Visibility } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMe } from "@/lib/queries";

const CHOICES = {
  private: { label: "Private", Icon: LockIcon },
  friends: { label: "Friends", Icon: UsersIcon },
  public: { label: "Public", Icon: GlobeIcon },
} satisfies Record<Visibility, unknown>;

/** With a private profile, a public playlist is for friends, until the profile opens again. */
function useActual(visibility: Visibility) {
  const isPrivate = useMe().data?.is_private ?? false;
  return { isPrivate, actual: isPrivate && visibility === "public" ? "friends" : visibility };
}

export function VisibilitySign({ visibility, iconOnly, className }: { visibility: Visibility; iconOnly?: boolean; className?: string }) {
  const { label, Icon } = CHOICES[useActual(visibility).actual];
  return (
    <span className={cn("whitespace-nowrap", className)} title={iconOnly ? label : "Who can see this playlist"}>
      <Icon className="mr-1 inline size-4 align-[-0.125em]" aria-hidden /> <span className={iconOnly ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}

export function VisibilityField({ value, onChange }: { value: Visibility; onChange: (value: Visibility) => void }) {
  const { isPrivate, actual } = useActual(value);
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Who can see it</legend>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-page/60 p-1">
        {(Object.keys(CHOICES) as Visibility[]).map((choice) => {
          const { label, Icon } = CHOICES[choice];
          return (
            <label
              key={choice}
              className="flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted-foreground transition-colors not-has-disabled:hover:text-foreground has-disabled:cursor-not-allowed has-disabled:opacity-40 has-checked:bg-elevated has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="visibility"
                className="sr-only"
                checked={actual === choice}
                disabled={isPrivate && choice === "public"}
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
