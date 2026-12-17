import { Slider as SliderPrimitive } from "@base-ui/react/slider";

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  className?: string;
}

export function Slider({ label, value, onChange, min = 0, max = 100, className }: SliderProps) {
  return (
    <SliderPrimitive.Root value={value} onValueChange={(next) => onChange(next as number)} min={min} max={max} className={className}>
      <SliderPrimitive.Control className="flex h-8 w-full cursor-pointer touch-none items-center select-none">
        <SliderPrimitive.Track className="h-1 w-full rounded-full bg-foreground/20">
          <SliderPrimitive.Indicator className="rounded-full bg-foreground" />
          <SliderPrimitive.Thumb aria-label={label} className="size-3.5 rounded-full bg-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring" />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}
