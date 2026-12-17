import { memo, useState } from "react";
import type { Person } from "@/lib/api";
import { cn } from "@/lib/cn";
import { designOf, PALETTES, pathsOf, SIDE, writeDesign, type Design } from "@/lib/pixel-avatar";

const SHOWN = 4;

/** A username can hold any character. */
export const profilePath = (username: string) => `/u/${encodeURIComponent(username)}`;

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

/** A few people side by side, and how many more. */
export function AvatarStack({ people }: { people: Person[] }) {
  return (
    <span className="flex -space-x-2">
      {people.slice(0, SHOWN).map((p) => (
        <span key={p.user_id} className="rounded-full ring-2 ring-page" data-tip={p.username}>
          <Avatar person={p} className="size-8" />
        </span>
      ))}
      {people.length > SHOWN && (
        <span className="grid size-8 place-items-center rounded-full bg-elevated text-xs font-semibold ring-2 ring-page">
          +{people.length - SHOWN}
        </span>
      )}
    </span>
  );
}
