import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { HOW_PATH, HowWord } from "@/components/how-link";
import { RecordDisc } from "@/components/ranking-badge";
import { Tab, Tabs } from "@/components/ui/tabs";
import { skinsQuery, useMe } from "@/lib/queries";
import { RECORD_NAMES } from "@/lib/ranking";
import { skinOf } from "@/lib/trophies";

const RECORDS = "/collection/records";

/** The skins to dress one's records with, and these records on the wall. */
export function CollectionPage() {
  const onRecords = useLocation().pathname === RECORDS;
  const { data: skins } = useQuery(skinsQuery);
  return (
    <>
      <title>Collection · Choosy</title>
      {/* The column on the left is as tall as the records worn: the tabs stay where they are from one to the other. */}
      <div className="flex flex-col gap-x-8 gap-y-6 pt-6 pb-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl">Collection</h1>
          <p className="mt-2 text-muted-foreground">
            {onRecords ? (
              <>
                Every ranking that <HowWord to={`${HOW_PATH}#records`}>earned a record</HowWord>.
              </>
            ) : (
              "Pick what your records look like."
            )}
          </p>
          <Tabs label="Collection" className="mt-4 mb-0">
            <Tab to="/collection" active={!onRecords}>
              Skins
              {onRecords && skins?.some((skin) => skin.is_new) && <span role="img" aria-label="New" className="mb-2 ml-1 inline-block size-2 rounded-full bg-primary" />}
            </Tab>
            <Tab to={RECORDS} active={onRecords}>
              Records
            </Tab>
          </Tabs>
        </div>
        {!onRecords && <Worn />}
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
