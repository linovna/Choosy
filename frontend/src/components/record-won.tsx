import { Dialog } from "@base-ui/react/dialog";
import { motion, useReducedMotion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { SwordsIcon } from "lucide-react";
import { toast } from "sonner";
import { use, useEffect, useRef } from "react";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { Halo } from "@/components/halo";
import { NewSkins } from "@/components/new-skins";
import { RecordDisc } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Playlist, RecordName } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";
import { RECORDS } from "@choosy/shared/ranking";
import { hasShareMenu, inviteUrl, sendLink } from "@/lib/invites";
import { inviteLinkQuery, useMe } from "@choosy/shared/queries";
import { goalOf, metalOf } from "@choosy/shared/record-names";
import { drawChallenge } from "@/lib/story";
import { grain, PURPLE, RAMPS } from "@choosy/shared/trophies/draw";
import { dressOf } from "@choosy/shared/trophies/skins";
import { WornSkin } from "@/lib/worn-skin";

/** The rarer, the more there is of everything. */
const STYLES: Record<RecordName, { text: string; rays: string; pieces: number }> = {
  gold: { text: "text-gold", rays: "text-gold/25", pieces: 32 },
  platinum: { text: "text-platinum", rays: "text-platinum/25", pieces: 48 },
  diamond: { text: "text-diamond", rays: "text-diamond/35", pieces: 80 },
};

/** In ms: the cover shows, turns over, and the record is there. The rest follows it. */
const TURNS_AT = 750;
const THERE_AT = 1050;
const TEXT_AT = 1.35;

interface RecordWonProps {
  playlist: Playlist;
  record: RecordName;
  onClose: () => void;
}

/** The whole window for the record just earned: the cover turns over, and its other side is the record. */
export function RecordWon({ playlist, record, onClose }: RecordWonProps) {
  const reduced = useReducedMotion();
  const keepGoing = useRef<HTMLButtonElement>(null);
  const { text, rays, pieces } = STYLES[record];
  const cover = playlist.picture_big ?? playlist.picture_med;
  const { rounds } = RECORDS.find((r) => r.name === record)!;
  const appears = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 20 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduced ? 0 : delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  });
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup
          initialFocus={keepGoing}
          className="fixed inset-0 isolate z-50 flex flex-col items-center justify-center gap-[clamp(1.25rem,4dvh,3rem)] overflow-x-hidden overflow-y-auto bg-page px-4 py-8 text-center duration-300 outline-none animate-in fade-in-0"
        >
          <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <Halo src={cover} opacity={0.35} />
          </div>
          <div className="group relative grid size-[min(68vw,44dvh)] shrink-0 place-items-center">
            <motion.div
              aria-hidden
              initial={{ opacity: 0, scale: reduced ? 1 : 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduced ? 0 : THERE_AT / 1000, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className={cn("pointer-events-none absolute -inset-[75%] -z-10", rays)}
            >
              <div className="record-rays size-full motion-safe:animate-[spin_60s_linear_infinite]" />
            </motion.div>
            {!reduced && (
              <>
                <motion.div
                  initial={{ opacity: 0, scale: 0.5, rotateY: 0 }}
                  animate={{ opacity: [0, 1, 1, 1, 0], scale: [0.5, 0.82, 0.78, 0.86, 0.86], rotateY: [0, 0, 0, 90, 90] }}
                  transition={{ duration: THERE_AT / 1000, times: [0, 0.35, TURNS_AT / THERE_AT, 0.93, 1], ease: "easeInOut" }}
                  transformTemplate={(_, generated) => `perspective(900px) ${generated}`}
                  className="absolute inset-0"
                >
                  <Cover src={cover} className="size-full shadow-2xl" />
                </motion.div>
                <Burst colours={[...RAMPS[record].slice(1), PURPLE]} pieces={pieces} delay={THERE_AT} />
              </>
            )}
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, rotateY: -90, scale: 0.86 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={
                reduced
                  ? { duration: 0.3 }
                  : { delay: (THERE_AT * 0.93) / 1000, type: "spring", stiffness: 130, damping: 11, opacity: { delay: (THERE_AT * 0.93) / 1000, duration: 0.01 } }
              }
              transformTemplate={(_, generated) => `perspective(900px) ${generated}`}
              className="size-full"
            >
              <RecordDisc record={record} of={playlist} ranking={playlist.playlist_id} cover={playlist.picture_med} arrives={THERE_AT + 750} twinkles shadow="drop-shadow-2xl" className="size-full" />
            </motion.div>
          </div>
          <div className="relative flex flex-col items-center gap-3">
            <motion.div {...appears(TEXT_AT)}>
              <Dialog.Title className={cn("font-display text-5xl leading-none font-extrabold first-letter:uppercase sm:text-7xl", text)}>{t("{record} record", { record: metalOf(record) })}</Dialog.Title>
            </motion.div>
            <motion.div {...appears(TEXT_AT + 0.15)}>
              <p className="line-clamp-2 max-w-xl text-xl font-semibold sm:text-2xl">{playlist.title}</p>
              <Dialog.Description className="mt-1 text-muted-foreground">{t("Every track has played {n} duels.", { n: rounds })}</Dialog.Description>
            </motion.div>
            <NewSkins beforeEyes className="mt-1" />
          </div>
          {/* Over the record, which stays behind for after. */}
          <motion.div {...appears(TEXT_AT + 0.35)} className="relative flex flex-wrap items-center justify-center gap-3">
            <Button ref={keepGoing} size="lg" onClick={onClose}>
              {t("Keep going")}
            </Button>
            <Link to={`/playlists/${playlist.playlist_id}`} className={buttonVariants({ variant: "secondary", size: "lg" })}>
              {t("See the ranking")}
            </Link>
            <Challenge playlist={playlist} record={record} />
          </motion.div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * A record is no news for strangers, but a good moment to ask a friend: the ranking is as precise as it gets. The link to compare
 * goes with a picture of the record, on a phone; a computer copies the link.
 */
function Challenge({ playlist, record }: { playlist: Playlist; record: RecordName }) {
  const { data: me } = useMe();
  const skin = dressOf(playlist, use(WornSkin));
  const cover = playlist.picture_big ?? playlist.picture_med;
  const { data: link } = useQuery({ ...inviteLinkQuery(playlist.playlist_id, true), enabled: me?.is_guest === false });
  // Drawn before the press: a phone only opens its share menu right after the touch.
  const { data: picture } = useQuery({
    queryKey: ["challenge", playlist.playlist_id, record, skin],
    queryFn: () => drawChallenge({ record, skin, ranking: playlist.playlist_id, title: playlist.title, cover }),
    enabled: hasShareMenu(),
    staleTime: Infinity,
    retry: false,
  });
  // A guest sends no link.
  if (me?.is_guest !== false) return null;
  const said = t("{record} on {title}. Would you agree with my ranking?", { record: goalOf(record), title: playlist.title });
  const text = said[0]!.toUpperCase() + said.slice(1);
  const send = async () => {
    if (!link) return;
    const url = inviteUrl(link.token);
    const file = picture && new File([picture], `choosy-${record}.png`, { type: "image/png" });
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        // Some apps drop the address given apart from a picture: it goes in the text.
        return await navigator.share({ files: [file], text: `${text} ${url}` });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    if ((await sendLink(text, url)) === "copied") toast.success(t("Link copied"));
  };
  return (
    <Button variant="secondary" size="lg" disabled={!link} onClick={() => void send()}>
      <SwordsIcon /> {t("Challenge a friend")}
    </Button>
  );
}

/** Small records and slivers of metal, thrown from behind what was just earned, which then fall. `delay` in ms. */
export function Burst({ colours, pieces, delay }: { colours: string[]; pieces: number; delay: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reach = Math.max(260, (box.current?.offsetWidth ?? 0) * 1.5);
    const flights = [...(box.current?.children ?? [])].map((piece, i) => {
      const angle = (i / pieces) * 2 * Math.PI + grain(i, 1);
      const far = reach * (0.45 + 0.55 * grain(i, 2));
      const [x, y] = [far * Math.cos(angle), far * Math.sin(angle) - reach * 0.15];
      const turn = 500 * (grain(i, 3) - 0.5);
      return piece.animate?.(
        [
          { transform: "translate(0, 0) scale(0)", opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
          { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
          { transform: `translate(${x * 1.12}px, ${y + reach * 0.75}px) rotate(${turn * 2.4}deg) scale(0.7)`, opacity: 0 },
        ],
        { duration: 1900 + 1100 * grain(i, 4), delay, fill: "both" },
      );
    });
    return () => flights.forEach((flight) => flight?.cancel());
  }, [pieces, delay]);
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 -z-10 grid place-items-center">
      {Array.from({ length: pieces }, (_, i) => {
        const isDisc = i % 3 === 0;
        const size = 8 + 10 * grain(i, 5);
        const colour = colours[i % colours.length]!;
        return (
          <span
            key={i}
            className="col-start-1 row-start-1 opacity-0"
            style={{
              width: size,
              height: isDisc ? size : size * 0.4,
              borderRadius: isDisc ? "50%" : 2,
              background: isDisc ? `radial-gradient(circle, var(--color-page) 0 12%, ${PURPLE} 14% 36%, ${colour} 38%)` : colour,
            }}
          />
        );
      })}
    </div>
  );
}
