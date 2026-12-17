import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { RecordDisc } from "@/components/ranking-badge";
import { Tab, Tabs } from "@/components/ui/tabs";
import { skinsQuery, useMe } from "@/lib/queries";
import { RECORD_NAMES } from "@/lib/ranking";
import { skinOf } from "@/lib/trophies";

const SKINS = "/collection/skins";

/** One's records on the wall, and the skins to dress them with. */
export function CollectionPage() {
  const onSkins = useLocation().pathname === SKINS;
  const { data: skins } = useQuery(skinsQuery);
  return (
    <>
      <title>Collection · Choosy</title>
      <div className="flex flex-col gap-x-8 gap-y-6 pt-6 pb-8 sm:flex-row sm:justify-between">
        <div>
          <div className="flex items-center justify-between gap-x-8 sm:justify-start">
            <h1 className="text-3xl sm:text-4xl">Collection</h1>
            <Tabs label="Collection" className="mb-0">
              <Tab to="/collection" active={!onSkins}>
                Records
              </Tab>
              <Tab to={SKINS} active={onSkins}>
                Skins
                {!onSkins && skins?.some((skin) => skin.is_new) && <span role="img" aria-label="New" className="mb-2 ml-1 inline-block size-2 rounded-full bg-primary" />}
              </Tab>
            </Tabs>
          </div>
          {onSkins && <p className="mt-2 text-muted-foreground">Pick what your records look like.</p>}
        </div>
        {onSkins && <Worn />}
      </div>
      <Outlet />
    </>
  );
}

/** The records in the skin worn, the one place where they are large enough to see every detail. */
function Worn() {
  const { data: me } = useMe();
  const worn = skinOf(me?.record_skin);
  return (
    <div className="group flex shrink-0 justify-center gap-3 sm:gap-5">
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc
          key={`${worn}.${record}`}
          record={record}
          skin={worn}
          ranking={i + 2}
          arrives={i * 80}
          delay={i * 80}
          twinkles
          className="size-[28vw] max-w-32 max-h-32 sm:size-24 lg:size-32"
        />
      ))}
    </div>
  );
}
