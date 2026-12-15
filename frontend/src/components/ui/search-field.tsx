import { SearchIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

interface SearchFieldProps extends Omit<ComponentProps<"input">, "onChange" | "type"> {
  label: string;
  onChange: (value: string) => void;
}

export function SearchField({ label, onChange, className, ...props }: SearchFieldProps) {
  return (
    <label className={cn("relative", className)}>
      <span className="sr-only">{label}</span>
      <SearchIcon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-full bg-muted pr-4 pl-10 text-base placeholder:text-muted-foreground sm:text-sm"
        {...props}
      />
    </label>
  );
}
