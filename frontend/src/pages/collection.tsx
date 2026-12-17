import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { PageHead } from "@/components/page-head";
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
      <div className="mb-8 flex flex-col gap-x-8 gap-y-6 sm:flex-row sm:justify-between">
        <div className="min-w-0 flex-1">
          <PageHead title="Collection" />
          <Tabs label="Collection">
            <Tab to="/collection" active={!onRecords}>
              Skins
              {onRecords && skins?.some((skin) => skin.is_new) && <span role="img" aria-label="New" className="mb-2 ml-1 inline-block size-2 rounded-full bg-primary" />}
            </Tab>
            <Tab to={RECORDS} active={onRecords}>
              Records
            </Tab>
          </Tabs>
          <p className="text-muted-foreground">{onRecords ? "Every ranking that earned a record." : "Pick what your records look like."}</p>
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
    <div className="group flex shrink-0 justify-center gap-3 sm:gap-5 sm:pt-4 lg:pt-0">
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
