import { useQuery } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { toast } from "sonner";
import { RecordDisc } from "@/components/ranking-badge";
import { Dialog } from "@/components/ui/dialog";
import { api, type Playlist } from "@choosy/shared/api";
import { areEyes } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { keep, skinsQuery, useMe, usePlaylistMutation } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { dressOf, isKnown, titleOfNone, titleOfWorn } from "@choosy/shared/trophies/skins";

/**
 * The skin of one record, for everyone who sees it, among those its owner found. Without a choice, it wears the skin chosen in
 * the collection, like all the others. A choice is tried on at once: the dialog stays open.
 */
export function RecordSkinDialog({ playlist, open, onOpenChange }: { playlist: Playlist; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: skins } = useQuery({ ...skinsQuery, enabled: open });
  const { data: me } = useMe();
  const dress = usePlaylistMutation((record_skin: string | null) => api.updatePlaylist(playlist.playlist_id, { record_skin }), keep.playlist);
  const record = recordOf(playlist).record ?? "gold";
  const chosen = dress.isPending ? dress.variables : playlist.record_skin;
  const found = ["classic", ...(skins ?? []).filter((s) => s.is_earned && !areEyes(s.name)).map((s) => s.name)].filter(isKnown);
  const options = [
    { value: null, title: titleOfNone(me?.record_skin), skin: dressOf({ mixed_skin: playlist.mixed_skin }, me?.record_skin) },
    ...[...new Set(found)].map((name) => ({ value: name, title: titleOfWorn(name), skin: name })),
  ];
  const choose = (value: string | null) => {
    if (value === chosen) return;
    dress.mutate(value, { onError: (error) => toast.error(error.message) });
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      wide
      title={t("The record of {title}", { title: playlist.title })}
      description={t("Its skin, wherever it shows, for everyone. The others keep theirs.")}
    >
      <div role="radiogroup" aria-label={t("Skin of this record")} className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
        {options.map(({ value, title, skin }) => (
          <button
            key={value ?? "worn"}
            type="button"
            role="radio"
            aria-checked={value === chosen}
            onClick={() => choose(value)}
            className="group relative flex flex-col items-center gap-2 rounded-2xl bg-card px-2 py-3 text-center transition-colors hover:bg-elevated aria-checked:ring-2 aria-checked:ring-primary"
          >
            {value === chosen && <CheckIcon className="absolute top-2 right-2 size-4 text-primary-text" aria-hidden />}
            <RecordDisc record={record} skin={skin} ranking={playlist.playlist_id} cover={playlist.picture_med} className="size-14" />
            <span className="text-xs font-semibold text-balance">{title}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
