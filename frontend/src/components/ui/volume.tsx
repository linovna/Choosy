import { Slider } from "@base-ui/react/slider";
import { Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { preferences, usePreferences } from "@/lib/preferences";

/** The one volume of the app: every preview follows it. */
export function Volume({ className }: { className?: string }) {
  const { volume } = usePreferences();
  const beforeMute = useRef(0.6);
  const Icon = volume === 0 ? VolumeXIcon : volume < 0.5 ? Volume1Icon : Volume2Icon;

  const toggleMute = () => {
    if (volume > 0) beforeMute.current = volume;
    preferences.set({ volume: volume > 0 ? 0 : beforeMute.current });
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button variant="ghost" size="icon" onClick={toggleMute} aria-label={volume === 0 ? "Unmute" : "Mute"}>
        <Icon />
      </Button>
      <Slider.Root
        value={Math.round(volume * 100)}
        onValueChange={(value) => preferences.set({ volume: (value as number) / 100 })}
        className="w-24"
      >
        <Slider.Control className="flex h-8 w-full cursor-pointer touch-none items-center select-none">
          <Slider.Track className="h-1 w-full rounded-full bg-foreground/20">
            <Slider.Indicator className="rounded-full bg-foreground" />
            <Slider.Thumb aria-label="Volume" className="size-3.5 rounded-full bg-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  );
}
