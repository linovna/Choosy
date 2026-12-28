import { useQuery } from "@tanstack/react-query";
import { DownloadIcon, ShareIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { hasShareMenu } from "@/lib/invites";
import { drawStory } from "@/lib/story";
import { t } from "@choosy/shared/i18n";
import type { Story } from "@choosy/shared/story";

interface StoryViewProps {
  stories: Story[];
  /** Where the image invites to: copied along, as an image cannot be pressed. */
  url: string;
}

/** An image made from what one is looking at, for a story: choose which, then one button. */
export function StoryView({ stories, url }: StoryViewProps) {
  const [chosen, setChosen] = useState(0);
  const story = stories[Math.min(chosen, stories.length - 1)]!;
  // Drawn before the press: a phone only opens its share menu right after the touch.
  const { data: image, error } = useQuery({
    queryKey: ["story", story.name, story.key, window.location.host],
    queryFn: () => drawStory(story, window.location.host),
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  });
  const [sends] = useState(() => hasShareMenu() && navigator.canShare?.({ files: [new File([], "story.png", { type: "image/png" })] }));
  const [busy, setBusy] = useState(false);

  const save = () => {
    if (!image) return;
    const link = document.createElement("a");
    link.href = image.address;
    link.download = `choosy-${story.name}.png`;
    link.click();
  };
  const send = async () => {
    if (!image) return;
    setBusy(true);
    const copied = navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    );
    try {
      if (sends) await navigator.share({ files: [new File([image.file], `choosy-${story.name}.png`, { type: "image/png" })] });
      else save();
      if (await copied) toast.success(sends ? t("Link copied") : t("Image saved, link copied"));
    } catch (failure) {
      // Closed without choosing anyone. Anything else: the image can still be saved.
      if (!(failure instanceof DOMException && failure.name === "AbortError")) save();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {stories.length > 1 && (
        <div role="group" aria-label={t("Which image")} className="-my-1 flex flex-wrap justify-center gap-1">
          {stories.map((s, i) => (
            <button
              key={s.name}
              type="button"
              aria-pressed={s === story}
              onClick={() => setChosen(i)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-elevated aria-pressed:text-foreground"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <ErrorText>{t("This image could not be drawn.")}</ErrorText>
      ) : image ? (
        <img src={image.address} alt={story.alt} className="mx-auto aspect-9/16 h-[min(52dvh,30rem)] animate-in rounded-2xl ring-1 ring-foreground/10 fade-in" />
      ) : (
        <Skeleton className="mx-auto aspect-9/16 h-[min(52dvh,30rem)] rounded-2xl" />
      )}
      <div>
        <Button size="lg" className="w-full" disabled={!image} busy={busy} onClick={() => void send()}>
          {!busy && (sends ? <ShareIcon /> : <DownloadIcon />)} {sends ? t("Share the image") : t("Save the image")}
        </Button>
        <p className="mt-3 text-center text-sm text-balance text-muted-foreground">{t("Your link is copied along: paste it in a Link sticker, on Instagram.")}</p>
      </div>
    </>
  );
}

interface StoryDialogProps extends StoryViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StoryDialog({ open, onOpenChange, ...view }: StoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t("Your story")}>
      <StoryView {...view} />
    </Dialog>
  );
}
