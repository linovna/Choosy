import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { EYES_GRID, EyesDetails, ShutEyes, SKIN_GRID, SkinDetails, Trio } from "@/components/skin-case";
import { Button } from "@/components/ui/button";
import { api, type Skin } from "@choosy/shared/api";
import { areEyes, eyesOf } from "@choosy/shared/eyes/names";
import { demoQuery, meQuery, skinsQuery, useMe, useProfileMutation } from "@choosy/shared/queries";
import { isKnown, skinOf } from "@choosy/shared/trophies/skins";

/** The skins of the records. */
export function SkinList() {
  return (
    <Wardrobe
      kind="records"
      grid={SKIN_GRID}
      label="Skin of your records"
      isMine={isKnown}
      wornOf={skinOf}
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
      label="Skin of the eyes"
      isMine={areEyes}
      wornOf={eyesOf}
      details={(name, how) => <EyesDetails name={name} how={how} />}
      hidden={() => <ShutEyes />}
    />
  );
}

const WORN = { records: "record_skin", eyes: "eyes_skin" } as const;

type WardrobeProps<Name extends string> = {
  kind: keyof typeof WORN;
  grid: string;
  label: string;
  isMine: (name: string) => name is Name;
  wornOf: (name: string | null | undefined) => Name;
  /** What a skin looks like, with its name and what earned it. */
  details: (name: Name, how: string | null) => ReactNode;
  /** What shows of one that is still to find. */
  hidden: (name: Name) => ReactNode;
};

/** The skins one has, to wear, and the others, to find. Never how many there are: nothing here is late. */
function Wardrobe<Name extends string>({ kind, grid, label, isMine, wornOf, details, hidden }: WardrobeProps<Name>) {
  const { data, error, refetch } = useQuery(skinsQuery);
  const { data: me } = useMe();
  const client = useQueryClient();
  const worn = wornOf(me?.[WORN[kind]]);

  const { mutate: wear } = useProfileMutation(api.chooseSkin);
  const choose = (name: Name) => {
    if (name === worn) return;
    const before = me;
    // At once: the choice is tried on as much as made.
    if (before) client.setQueryData(meQuery.queryKey, { ...before, [WORN[kind]]: name });
    wear(name, {
      onError: (failure) => {
        client.setQueryData(meQuery.queryKey, before);
        toast.error(failure.message);
      },
    });
  };

  // What was new when the page opened stays marked until it is left.
  const { mutate: see, data: fresh } = useMutation({
    mutationFn: async (names: string[]) => {
      await api.markSkinsSeen(kind);
      return names;
    },
    onSuccess: (names) =>
      client.setQueryData(skinsQuery.queryKey, (skins) => skins?.map((skin) => (names.includes(skin.name) ? { ...skin, is_new: false } : skin))),
  });
  useEffect(() => {
    const names = data?.filter((skin) => skin.is_new && isMine(skin.name)).map((skin) => skin.name) ?? [];
    if (names.length > 0) see(names);
  }, [data, see, isMine]);

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  const skins = data?.filter((skin): skin is Skin & { name: Name } => isMine(skin.name));
  if (!skins)
    return (
      <div className={grid} aria-label="Loading">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  const toFind = skins.filter((skin) => !skin.is_earned);
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl">Yours</h2>
        <TestUnlock all={toFind.length > 0} />
      </div>
      <div role="radiogroup" aria-label={label} className={grid}>
        {skins.filter((skin) => skin.is_earned).map(({ name, how }) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === worn}
            onClick={() => choose(name)}
            className="group relative flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4 transition-colors hover:bg-elevated aria-checked:ring-2 aria-checked:ring-primary"
          >
            {name === worn && <CheckIcon className="absolute top-3 right-3 size-4 text-primary-text" aria-hidden />}
            {fresh?.includes(name) && (
              <span className="absolute -top-2 left-3 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">New</span>
            )}
            {details(name, how)}
          </button>
        ))}
      </div>
      {toFind.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 text-2xl">To find</h2>
          <ul className={grid}>
            {toFind.map(({ name, how }) => (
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
      {all ? "Test: unlock all" : "Test: only mine"}
    </Button>
  );
}
