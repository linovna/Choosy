import { ChevronDownIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { EyesWon } from "@/components/eyes-won";
import { RankingProgress } from "@/components/feedback";
import { MixDone } from "@/components/mix-done";
import { RecordWon } from "@/components/record-won";
import { Menu, MenuChoice, MenuContent, MenuRadioGroup, MenuTrigger } from "@/components/ui/menu";
import type { MixKind } from "@choosy/shared/api";
import { duelTools } from "@/lib/duel-tools";
import { useEyesWon } from "@/lib/eyes-won";
import { t } from "@choosy/shared/i18n";
import { createMix, MIX_DUELS, MIX_KINDS, MIXES, playedIn, useMix } from "@choosy/shared/mix";
import { usePlaylist } from "@choosy/shared/queries";
import { DuelScreen } from "@/pages/duel";

/** Duels from everything one ranks: another ranking each time. */
export function MixPage() {
  const [mix] = useState(() => createMix(duelTools));
  const state = useMix(mix);
  const [kind, setKind] = useState<MixKind>("classic");
  const source = useMemo(() => mix.source(kind), [mix, kind]);
  const played = playedIn(state);

  // Eyes earned with a record come after it.
  const [afterRecord, setAfterRecord] = useState(false);
  const eyesWon = useEyesWon(afterRecord);

  return (
    <DuelScreen
      source={source}
      title={t(MIXES[kind].name)}
      back="/"
      caption={(duel) => duel.playlist_id && <From key={duel.playlist_id} playlistId={duel.playlist_id} />}
      interlude={
        state.won ? (
          <RecordWon
            {...state.won}
            onClose={() => {
              mix.celebrated();
              setAfterRecord(true);
            }}
          />
        ) : (
          eyesWon.eyes && <EyesWon eyes={eyesWon.eyes} how={eyesWon.how} onClose={eyesWon.done} />
        )
      }
      pause={(keepGoing) => (
        <MixDone
          answers={played}
          onAnother={() => {
            mix.restart();
            keepGoing();
          }}
        />
      )}
      header={(isAnswering) => (
        <>
          <div className="flex items-center justify-between gap-3 text-sm">
            <KindMenu kind={kind} kinds={state.kinds} onChange={setKind} disabled={isAnswering} />
            <span className="shrink-0 text-muted-foreground tabular-nums" aria-label={t("{n} of {total} duels", { n: played.length, total: MIX_DUELS })}>
              {played.length}/{MIX_DUELS}
            </span>
          </div>
          <RankingProgress label={t("Mix progress")} value={Math.min(1, played.length / MIX_DUELS)} className="mt-1" />
        </>
      )}
    />
  );
}

/** Where both songs come from: the only thing that says it here. */
function From({ playlistId }: { playlistId: number }) {
  const { data: playlist } = usePlaylist(playlistId);
  return playlist && t("From {title}", { title: playlist.title });
}

interface KindMenuProps {
  kind: MixKind;
  /** Those with enough music. */
  kinds: MixKind[];
  onChange: (kind: MixKind) => void;
  disabled: boolean;
}

function KindMenu({ kind, kinds, onChange, disabled }: KindMenuProps) {
  return (
    <Menu>
      {/* It keeps its look for the moment that the result of a duel lasts. */}
      <MenuTrigger disabled={disabled} aria-label={t("Change mix: {name}", { name: t(MIXES[kind].name) })} className="-ml-2 flex min-w-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold transition-colors hover:bg-foreground/10">
        <span className="truncate">{t(MIXES[kind].name)}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
      </MenuTrigger>
      <MenuContent align="start" className="w-72">
        <MenuRadioGroup value={kind} onValueChange={(chosen) => onChange(chosen as MixKind)}>
          {MIX_KINDS.map((k) => {
            const isOpen = k === kind || kinds.includes(k);
            return (
              <MenuChoice key={k} value={k} disabled={!isOpen} detail={isOpen ? t(MIXES[k].about) : t("Not enough music for it now")}>
                {t(MIXES[k].name)}
              </MenuChoice>
            );
          })}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
