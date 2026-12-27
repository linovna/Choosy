import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Halo } from "@/components/halo";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { DENSE, PickTile, PicksBar, useImportPicks, WALL, WallBadge, WallBadges } from "@/components/picks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { CATEGORIES, FIRST_ALBUMS, MAX_PICKS, type FirstAlbum } from "@choosy/shared/first-albums";
import { coverUrl } from "@choosy/shared/cover-size";
import { t } from "@choosy/shared/i18n";

const FIRST_EXTRA = CATEGORIES.find((c) => c.extra);
const COVER_SIZE = DENSE ? 500 : 250;

/** The home page of someone who has nothing to rank yet: pick the albums you know, and the first duel starts. */
export function FirstAlbums({ onImport, onLeave }: { onImport: () => void; onLeave: () => void }) {
  const [picks, setPicks] = useState<FirstAlbum[]>([]);
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [allCategories, setAllCategories] = useState(false);
  const eyes = useRef<MascotHandle>(null);
  const wall = useRef<HTMLUListElement>(null);
  const full = picks.length === MAX_PICKS;

  useEffect(() => eyes.current?.play("plead"), []);

  const start = useImportPicks(onLeave);
  const { reset } = start;
  const toggle = useCallback(
    (album: FirstAlbum, picked: boolean) => {
      reset();
      setPicks((all) => (picked ? all.filter((a) => a !== album) : [...all, album]));
      if (!picked) eyes.current?.play("delight");
    },
    [reset],
  );

  const show = (next: typeof category) => {
    setCategory(next);
    // From far down the wall, the new one is seen from its start.
    if (wall.current && wall.current.getBoundingClientRect().top < 0) wall.current.scrollIntoView();
  };

  const last = picks.at(-1);
  return (
    <section aria-labelledby="first-albums" className="relative isolate pt-6 sm:pt-8">
      <div className="absolute inset-x-[-50vw] -top-8 -z-10 h-80 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={last && coverUrl(last, 250)} opacity={0.3} className="scale-150 saturate-150" />
      </div>

      <div className="flex flex-col items-center text-center">
        <BigMascot ref={eyes} className="h-16 sm:h-24" />
        <h1 id="first-albums" className="mt-6 text-3xl text-balance sm:text-5xl">
          {t("Which albums do you know by heart?")}
        </h1>
        <p className="mt-3 text-balance text-muted-foreground">{t("Pick a few, then rank their songs two at a time.")}</p>
      </div>

      <WallBadges className="mt-4 sm:mt-6 sm:justify-center">
        {CATEGORIES.filter((c) => allCategories || !c.extra).map((c) => (
          <WallBadge
            key={c.name}
            aria-pressed={c === category}
            // The focus goes from "More", which leaves, to the first badge it brings.
            autoFocus={c === FIRST_EXTRA}
            onClick={() => show(c)}
            className={c.extra ? "animate-in duration-300 ease-out-soft fade-in slide-in-from-left-2" : undefined}
          >
            {t(c.name)}
          </WallBadge>
        ))}
        {!allCategories && (
          <WallBadge quiet aria-label={t("More categories")} onClick={() => setAllCategories(true)}>
            {t("More")}
          </WallBadge>
        )}
      </WallBadges>

      <ul ref={wall} className={cn(WALL, "mt-1 scroll-mt-36 sm:mt-3 lg:scroll-mt-20")}>
        {FIRST_ALBUMS.filter(category.has).map((album) => {
          const picked = picks.includes(album);
          return <Album key={album.id} album={album} picked={picked} full={full && !picked} busy={start.isPending} onToggle={toggle} />;
        })}
      </ul>

      <PicksBar
        count={picks.length}
        full={full}
        start={start}
        onStart={() => start.mutate(picks.map(({ id, title }) => ({ kind: "album", id, title })))}
      >
        <Button variant="secondary" size="lg" onClick={onImport} disabled={start.isPending} className="max-sm:px-4 max-sm:text-sm">
          {t("Import from Deezer")}
        </Button>
      </PicksBar>
    </section>
  );
}

interface AlbumProps {
  album: FirstAlbum;
  picked: boolean;
  /** No more can be picked, this one included. */
  full: boolean;
  busy: boolean;
  onToggle: (album: FirstAlbum, picked: boolean) => void;
}

/** There are more than a hundred: a pick only draws its own again. */
const Album = memo(function Album({ album, picked, full, busy, onToggle }: AlbumProps) {
  return (
    <li>
      <PickTile
        title={album.title}
        author={album.artist}
        cover={coverUrl(album, COVER_SIZE)}
        picked={picked}
        locked={full || busy}
        faded={full}
        onToggle={() => onToggle(album, picked)}
      />
    </li>
  );
});
