import { memo, useState } from "react";
import type { Person } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { designOf, PALETTES, pathsOf, SIDE, writeDesign, type Design } from "@choosy/shared/pixel-avatar";

const SHOWN = 4;

/** The drawing, at any size: sharp pixels, and no request. */
export const PixelAvatar = memo(function PixelAvatar({ design, className }: { design: Design; className?: string }) {
  return (
    <svg viewBox={`0 0 ${SIDE} ${SIDE}`} className={cn("block shrink-0 rounded-full", className)} style={{ background: PALETTES[design.palette][0] }} aria-hidden>
      {pathsOf(design).map(({ color, d }) => (
        <path key={color} fill={color} d={d} />
      ))}
    </svg>
  );
}, (a, b) => a.className === b.className && writeDesign(a.design) === writeDesign(b.design));

/** The photo of someone, or their drawing. Their name is written next to it. */
export function Avatar({ person, className }: { person: Pick<Person, "user_id" | "avatar_url" | "avatar_design">; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const { avatar_url: photo } = person;
  if (!photo || photo === broken) return <PixelAvatar design={designOf(person)} className={cn("size-9", className)} />;
  return (
    <img src={photo} alt="" draggable={false} onError={() => setBroken(photo)} className={cn("size-9 shrink-0 rounded-full bg-muted object-cover", className)} />
  );
}

/** A group: up to four faces, in one circle that they share. Two share it by the middle; of three, the first one has a whole side. */
export function AvatarCircle({ people, className }: { people: Person[]; className?: string }) {
  const shown = people.slice(0, 4);
  return (
    <span className={cn("grid shrink-0 grid-flow-col grid-rows-2 gap-0.5 overflow-hidden rounded-full", shown.length > 1 && "grid-cols-2", className)} aria-hidden>
      {shown.map((person, i) => (
        <span key={person.user_id} className={cn("relative overflow-hidden", (shown.length < 3 || (shown.length === 3 && i === 0)) && "row-span-2")}>
          <Avatar person={person} className="absolute top-1/2 left-1/2 size-auto h-full min-h-full min-w-full -translate-1/2 rounded-none" />
        </span>
      ))}
    </span>
  );
}

/** A few people side by side, and how many more. */
/** `nb`: how many they are in all, when `people` are only some of them. */
export function AvatarStack({ people, nb = people.length }: { people: Person[]; nb?: number }) {
  return (
    <span className="flex -space-x-2">
      {people.slice(0, SHOWN).map((p) => (
        <span key={p.user_id} className="rounded-full ring-2 ring-page" data-tip={p.username}>
          <Avatar person={p} className="size-8" />
        </span>
      ))}
      {nb > Math.min(people.length, SHOWN) && (
        <span className="grid size-8 place-items-center rounded-full bg-elevated text-xs font-semibold ring-2 ring-page">
          +{nb - Math.min(people.length, SHOWN)}
        </span>
      )}
    </span>
  );
}
