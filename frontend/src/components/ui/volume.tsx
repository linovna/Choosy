import { Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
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
      <Slider label="Volume" value={Math.round(volume * 100)} onChange={(value) => preferences.set({ volume: value / 100 })} className="w-24" />
    </div>
  );
}
