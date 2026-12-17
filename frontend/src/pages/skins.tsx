import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { RecordDisc } from "@/components/ranking-badge";
import { Button } from "@/components/ui/button";
import { api, type Skin } from "@/lib/api";
import { cn } from "@/lib/cn";
import { demoQuery, meQuery, skinsQuery, useMe, useProfileMutation } from "@/lib/queries";
import { RECORD_NAMES } from "@/lib/ranking";
import { isKnown, skinNamed, skinOf, type SkinName } from "@/lib/trophies";

type KnownSkin = Skin & { name: SkinName };

/** The skins one has, to wear, and the others, to find. Never how many there are: nothing here is late. */
export function SkinList() {
  const { data, error, refetch } = useQuery(skinsQuery);
  const { data: me } = useMe();
  const client = useQueryClient();
  const worn = skinOf(me?.record_skin);

  const { mutate: wear } = useProfileMutation(api.chooseSkin);
  const choose = (name: SkinName) => {
    if (name === worn) return;
    const before = me;
    // At once: the choice is tried on as much as made.
    if (before) client.setQueryData(meQuery.queryKey, { ...before, record_skin: name });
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
      await api.markSkinsSeen();
      return names;
    },
    onSuccess: () => client.setQueryData(skinsQuery.queryKey, (skins) => skins?.map((skin) => ({ ...skin, is_new: false }))),
  });
  useEffect(() => {
    const names = data?.filter((skin) => skin.is_new).map((skin) => skin.name) ?? [];
    if (names.length > 0) see(names);
  }, [data, see]);

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  const skins = data?.filter((skin): skin is KnownSkin => isKnown(skin.name));
  const toFind = skins?.filter((skin) => !skin.is_earned) ?? [];
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-muted-foreground">Pick what your records look like.</p>
        <div className="group flex shrink-0 gap-1.5 sm:gap-3">
          {RECORD_NAMES.map((record, i) => (
            <RecordDisc key={`${worn}.${record}`} record={record} skin={worn} ranking={i + 2} arrives={i * 80} delay={i * 80} className="size-11" />
          ))}
        </div>
      </div>

      {!skins ? (
        <div className={GRID} aria-label="Loading">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-2xl">Yours</h2>
            <TestUnlock all={toFind.length > 0} />
          </div>
          <div role="radiogroup" aria-label="Skin of your records" className={GRID}>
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
                <Trio skin={name} />
                <span>
                  <span className="block text-sm font-semibold">{skinNamed(name).title}</span>
                  {/* What was done to deserve it, to look back on. */}
                  <span className="mt-0.5 block text-xs text-balance text-muted-foreground">{how ?? "Yours from the start"}</span>
                </span>
              </button>
            ))}
          </div>
          {toFind.length > 0 && (
            <>
              <h2 className="mt-10 mb-4 text-2xl">To find</h2>
              <ul className={GRID}>
                {toFind.map(({ name, how }) => (
                  <li key={name} className="group flex flex-col items-center gap-3 rounded-2xl border border-border px-2 py-4 text-center">
                    {/* Its outline only: the colours are the surprise. */}
                    <Trio skin={name} className="opacity-20 brightness-0 invert" />
                    <span className="text-sm text-muted-foreground">{how}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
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

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5";

function Trio({ skin, className }: { skin: SkinName; className?: string }) {
  return (
    <span className={cn("flex gap-1.5", className)}>
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc key={record} record={record} skin={skin} ranking={i + 2} delay={i * 80} className="size-10 sm:size-11" />
      ))}
    </span>
  );
}
