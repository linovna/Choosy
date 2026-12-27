import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { EYES_GRID, EyesDetails, MixedDetails, ShutEyes, SKIN_GRID, SkinDetails, Trio } from "@/components/skin-case";
import { Button } from "@/components/ui/button";
import { api, type Skin } from "@choosy/shared/api";
import { areEyes } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { demoQuery } from "@choosy/shared/queries";
import { isKnown, ONE_OF_EACH } from "@choosy/shared/trophies/skins";
import { useWardrobe, useWorn, type SkinKind } from "@choosy/shared/wardrobe";

/** The skins of the records. */
export function SkinList() {
  return (
    <Wardrobe
      kind="records"
      grid={SKIN_GRID}
      label={t("Skin of my records")}
      isMine={isKnown}
      details={(name, how) => <SkinDetails name={name} how={how} />}
      // Its outline only: the colours are the surprise.
      hidden={(name) => <Trio skin={name} className="opacity-20 brightness-0 invert" />}
    />
  );
}

/** Those of the eyes. */
export function EyesList() {
  return (
    <Wardrobe
      kind="eyes"
      grid={EYES_GRID}
      label={t("Skin of the eyes")}
      isMine={areEyes}
      details={(name, how) => <EyesDetails name={name} how={how} />}
      hidden={() => <ShutEyes />}
    />
  );
}

type WardrobeProps<Name extends string> = {
  kind: SkinKind;
  grid: string;
  label: string;
  isMine: (name: string) => name is Name;
  /** What a skin looks like, with its name and what earned it. */
  details: (name: Name, how: string | null) => ReactNode;
  /** What shows of one that is still to find. */
  hidden: (name: Name) => ReactNode;
};

/** The skins one has, to wear, and the others, to find. Never how many there are: nothing here is late. */
function Wardrobe<Name extends string>({ kind, grid, label, isMine, details, hidden }: WardrobeProps<Name>) {
  const { mine, canMix, toFind, fresh, error, refetch } = useWardrobe(kind);
  const { worn, wear } = useWorn(kind, toast.error);
  const choices = [
    ...(canMix ? [{ name: ONE_OF_EACH, look: <MixedDetails found={mine!.map((skin) => skin.name)} /> }] : []),
    ...(mine ?? []).flatMap(({ name, how }) => (isMine(name) ? [{ name, look: details(name, how ?? null) }] : [])),
  ];
  const named = (skins: Skin[]) => skins.filter((skin): skin is Skin & { name: Name } => isMine(skin.name));

  if (error && !mine) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!mine || !toFind)
    return (
      <div className={grid} aria-label={t("Loading")}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl">{t("Yours")}</h2>
        <TestUnlock all={toFind.length > 0} />
      </div>
      <div role="radiogroup" aria-label={label} className={grid}>
        {choices.map(({ name, look }) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === worn}
            onClick={() => wear(name)}
            className="group relative flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4 transition-colors hover:bg-elevated aria-checked:ring-2 aria-checked:ring-primary"
          >
            {name === worn && <CheckIcon className="absolute top-3 right-3 size-4 text-primary-text" aria-hidden />}
            {fresh?.includes(name) && (
              <span className="absolute -top-2 left-3 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{t("New")}</span>
            )}
            {look}
          </button>
        ))}
      </div>
      {toFind.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 text-2xl">{t("To find")}</h2>
          <ul className={grid}>
            {named(toFind).map(({ name, how }) => (
              <li key={name} className="group flex flex-col items-center gap-3 rounded-2xl border border-border px-2 py-4 text-center">
                {hidden(name)}
                <span className="text-sm text-balance text-muted-foreground">{how}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** In test mode only: to see every skin without earning it, then to go back. */
function TestUnlock({ all }: { all: boolean }) {
  const inTestMode = !!useQuery(demoQuery).data?.test_accounts?.length;
  const client = useQueryClient();
  const unlock = useMutation({
    mutationFn: api.unlockSkins,
    // The skin worn may have gone too, here and on the profile.
    onSuccess: () => client.invalidateQueries(),
    onError: (error) => toast.error(error.message),
  });
  if (!inTestMode) return null;
  return (
    <Button size="sm" variant="secondary" onClick={() => unlock.mutate(all)} busy={unlock.isPending}>
      {all ? t("Test: unlock all") : t("Test: only mine")}
    </Button>
  );
}
