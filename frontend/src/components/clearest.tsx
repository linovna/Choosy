import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { Halo } from "@/components/halo";
import { thumbnail } from "@choosy/shared/cover-size";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { clearestQuery } from "@choosy/shared/queries";

/** One song far above the others of its ranking: each of them is a point on a line, and the favourite is alone at its end. */
export function Clearest() {
  const { data } = useQuery(clearestQuery);
  if (!data) return null;
  const { track, playlist_id, playlist_title, ratings } = data;
  const [first = 0, ...others] = ratings;
  const last = Math.min(...others);
  return (
    <section aria-label={t("Your clearest favourite")} className="mb-9">
      <h2 className="mb-4 text-xl sm:text-2xl">{t("Your clearest favourite")}</h2>
      <div className="relative isolate overflow-hidden rounded-3xl bg-card p-5 transition-colors hover:bg-elevated sm:p-7">
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <Halo src={thumbnail(track.cover_url)} opacity={0.45} className="saturate-150" />
        </div>
        <Link to={`/playlists/${playlist_id}`} className="font-display text-2xl leading-tight font-extrabold tracking-tight wrap-break-word after:absolute after:inset-0 after:rounded-3xl sm:text-4xl">
          {track.title}
        </Link>
        <p className="mt-1.5 text-sm text-foreground/75 sm:text-base">
          {tn(others.length, "Far ahead of the other song of {title}", "Far ahead of the {n} other songs of {title}", { title: playlist_title })}
        </p>
        <div className="mt-5 flex items-center" aria-hidden>
          {/* Up to the middle of the cover, where its own point would be. */}
          <div className="relative -mr-9 h-3 flex-1">
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-linear-to-r from-foreground/25 from-40% to-foreground/90" />
            {others.map((rating, i) => (
              <span key={i} className="absolute top-0 size-3 rounded-full bg-muted-foreground ring-2 ring-page/55" style={{ left: `${((rating - last) / (first - last)) * 100}%` }} />
            ))}
          </div>
          <Cover src={thumbnail(track.cover_url)} className="relative size-18 shrink-0 rounded-lg shadow-2xl ring-[2.5px] ring-foreground" />
        </div>
      </div>
    </section>
  );
}
