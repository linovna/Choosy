import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { RecordDisc } from "@/components/ranking-badge";
import { api, type Skin } from "@/lib/api";
import { cn } from "@/lib/cn";
import { meQuery, skinsQuery, useMe, useProfileMutation } from "@/lib/queries";
import { RECORD_NAMES } from "@/lib/ranking";
import { isKnown, skinNamed, skinOf, type SkinName } from "@/lib/trophies";

type KnownSkin = Skin & { name: SkinName };

/** The skins one has, to wear, and the others, to find. Never how many there are: nothing here is late. */
export function CollectionPage() {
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
      <title>Collection · Choosy</title>
      <h1 className="pt-6 text-3xl sm:text-4xl">Collection</h1>
      <p className="mt-2 text-muted-foreground">Pick what your records look like, here and on your profile.</p>

      <div className="mt-8 flex flex-col items-center gap-5 rounded-3xl bg-card px-4 py-8 sm:py-12">
        <div className="flex items-center gap-4 sm:gap-10">
          {RECORD_NAMES.map((record, i) => (
            <RecordDisc key={`${worn}.${record}`} record={record} skin={worn} ranking={i + 2} className="size-24 animate-in duration-300 fade-in zoom-in-75 sm:size-36" />
          ))}
        </div>
        <p className="font-display text-2xl font-extrabold">{skinNamed(worn).title}</p>
      </div>

      {!skins ? (
        <div className={cn(GRID, "mt-10")} aria-label="Loading">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <h2 className="mt-12 mb-5 text-2xl">Yours</h2>
          <div role="radiogroup" aria-label="Skin of your records" className={GRID}>
            {skins.filter((skin) => skin.is_earned).map(({ name, how }) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={name === worn}
                title={how ?? undefined}
                onClick={() => choose(name)}
                className="group relative flex flex-col items-center gap-4 rounded-2xl bg-card px-3 py-6 transition-colors hover:bg-elevated aria-checked:ring-2 aria-checked:ring-primary"
              >
                {name === worn && <CheckIcon className="absolute top-3 right-3 size-4 text-primary-text" aria-hidden />}
                {fresh?.includes(name) && (
                  <span className="absolute -top-2 left-3 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">New</span>
                )}
                <Trio skin={name} className="transition-transform duration-300 ease-out-soft group-hover:scale-110" />
                <span className="font-semibold">{skinNamed(name).title}</span>
              </button>
            ))}
          </div>
          {toFind.length > 0 && (
            <>
              <h2 className="mt-12 mb-5 text-2xl">To find</h2>
              <ul className={GRID}>
                {toFind.map(({ name, how }) => (
                  <li key={name} className="flex flex-col items-center gap-4 rounded-2xl border border-border px-3 py-6 text-center">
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

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4";

function Trio({ skin, className }: { skin: SkinName; className?: string }) {
  return (
    <span className={cn("flex gap-1.5", className)}>
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc key={record} record={record} skin={skin} ranking={i + 2} className="size-10 sm:size-12" />
      ))}
    </span>
  );
}
