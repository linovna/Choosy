import { Dialog } from "@base-ui/react/dialog";
import { ImageIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { Burst } from "@/components/record-won";
import { StoryDialog } from "@/components/story-dialog";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { EYES, type EyesName } from "@/lib/eyes/names";
import { useProfileMutation } from "@/lib/queries";
import { eyesStory } from "@/lib/story";
import { LILAC, PURPLE } from "@/lib/trophies/draw";

/** In ms: the eyes come in shut, then open on what they won. The rest follows them. */
const OPEN_AT = 1100;
const TEXT_AT = 1.5;

interface EyesWonProps {
  eyes: EyesName;
  /** What earned them. */
  how: string | null;
  onClose: () => void;
}

/** The whole window for eyes just earned, rarer than any record: they arrive with their eyes shut, and open them on the person. */
export function EyesWon({ eyes, how, onClose }: EyesWonProps) {
  const reduced = useReducedMotion();
  const look = useRef<MascotHandle>(null);
  const place = useRef<HTMLDivElement>(null);
  const wearButton = useRef<HTMLButtonElement>(null);
  const [drawing, setDrawing] = useState<string>();
  const { mutate: wear, isPending } = useProfileMutation(api.chooseSkin);
  const title = EYES[eyes];

  useEffect(() => {
    if (reduced) return;
    look.current?.shut(true);
    const opening = setTimeout(() => {
      look.current?.shut(false);
      look.current?.play("delight");
    }, OPEN_AT);
    return () => clearTimeout(opening);
  }, [reduced]);

  // The eyes as they are on screen, at rest, for the image of a story.
  const makeStory = () => {
    const svg = place.current?.querySelector("svg");
    if (!svg) return;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", "720");
    copy.setAttribute("height", "384");
    copy.removeAttribute("class");
    setDrawing(new XMLSerializer().serializeToString(copy));
  };

  const appears = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 20 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduced ? 0 : delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup
          initialFocus={wearButton}
          className="fixed inset-0 isolate z-50 flex flex-col items-center justify-center gap-[clamp(1.25rem,4dvh,3rem)] overflow-x-hidden overflow-y-auto bg-page px-4 py-8 text-center duration-300 outline-none animate-in fade-in-0"
        >
          <motion.div
            aria-hidden
            initial={{ opacity: 0, scale: reduced ? 1 : 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduced ? 0 : 0.2, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 -z-10"
            style={{ background: `radial-gradient(circle at 50% 42%, ${PURPLE}40, transparent 55%)` }}
          />
          <div className="relative grid h-[min(30vw,26dvh)] w-[min(60vw,52dvh)] shrink-0 place-items-center">
            <motion.div
              aria-hidden
              initial={{ opacity: 0, scale: reduced ? 1 : 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduced ? 0 : OPEN_AT / 1000, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute -inset-[90%] -z-10 text-primary/25"
            >
              <div className="record-rays size-full motion-safe:animate-[spin_60s_linear_infinite]" />
            </motion.div>
            {!reduced && <Burst colours={[PURPLE, LILAC, "#ffffff", "#ead6ff"]} pieces={64} delay={OPEN_AT} />}
            <motion.div
              ref={place}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.3, y: 40 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: [0.3, 1, 1, 1.12, 1], y: [40, 0, 0, -12, 0] }}
              transition={
                reduced
                  ? { duration: 0.3 }
                  : { duration: 1.6, times: [0, 0.35, 0.62, 0.75, 1], ease: "easeOut", opacity: { duration: 0.3 } }
              }
              className="size-full"
            >
              <MascotSymbol ref={look} skin={eyes} life="asked" follow="everywhere" className="size-full" />
            </motion.div>
          </div>
          <div className="relative flex flex-col items-center gap-3">
            <motion.p {...appears(TEXT_AT)} className="rounded-full border border-primary/50 bg-primary/25 px-4 py-1 text-sm font-semibold text-primary-text">
              New eyes
            </motion.p>
            <motion.div {...appears(TEXT_AT + 0.1)}>
              <Dialog.Title className="font-display text-5xl leading-none font-extrabold sm:text-7xl">{title}</Dialog.Title>
            </motion.div>
            {how && (
              <motion.div {...appears(TEXT_AT + 0.2)}>
                <Dialog.Description className="max-w-md text-balance text-muted-foreground">{how}</Dialog.Description>
              </motion.div>
            )}
          </div>
          {drawing && (
            <StoryDialog open onOpenChange={(open) => !open && setDrawing(undefined)} url={window.location.origin} stories={[eyesStory({ title, how: how ?? "", drawing })]} />
          )}
          <motion.div {...appears(TEXT_AT + 0.4)} className="relative flex flex-wrap items-center justify-center gap-3">
            <Button ref={wearButton} size="lg" busy={isPending} onClick={() => wear(eyes, { onSuccess: onClose })}>
              Wear them
            </Button>
            <Button variant="secondary" size="lg" onClick={makeStory}>
              <ImageIcon /> Make a story
            </Button>
            <Button variant="ghost" size="lg" onClick={onClose}>
              Not now
            </Button>
          </motion.div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
