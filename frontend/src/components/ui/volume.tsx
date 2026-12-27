import { Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { t } from "@choosy/shared/i18n";
import { cn } from "@/lib/cn";
import { preferences, usePreference } from "@/lib/preferences";

/** The one volume of the app: every preview follows it. Not on a touch screen, which has its own buttons (see `player.ts`). */
export function Volume({ className }: { className?: string }) {
  const volume = usePreference("volume");
  const Icon = volume === 0 ? VolumeXIcon : volume < 0.5 ? Volume1Icon : Volume2Icon;

  const toggleMute = () =>
    preferences.set(volume > 0 ? { volume: 0, volumeBeforeMute: volume } : { volume: preferences.get().volumeBeforeMute });

  return (
    <div className={cn("flex items-center gap-1 pointer-coarse:hidden", className)}>
      <Button variant="ghost" size="icon" onClick={toggleMute} aria-label={volume === 0 ? t("Unmute") : t("Mute")}>
        <Icon />
      </Button>
      <Slider label={t("Volume")} value={Math.round(volume * 100)} onChange={(value) => preferences.set({ volume: value / 100 })} className="min-w-24 flex-1" />
    </div>
  );
}
