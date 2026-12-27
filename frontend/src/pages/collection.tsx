import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { BigMascot } from "@/components/mascot";
import { PageHead } from "@/components/page-head";
import { RecordDisc } from "@/components/ranking-badge";
import { Tab, Tabs } from "@/components/ui/tabs";
import { areEyes } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { skinsQuery, useMe } from "@choosy/shared/queries";
import { RECORD_NAMES } from "@choosy/shared/ranking";
import { isKnown, ONE_OF_EACH, someOf, titleOfWorn, wornOf } from "@choosy/shared/trophies/skins";

const EYES = "/collection/eyes";
const RECORDS = "/collection/records";

/** The skins to dress one's records and the eyes with, and these records on the wall. */
export function CollectionPage() {
  const { pathname } = useLocation();
  const onRecords = pathname === RECORDS;
  const onEyes = pathname === EYES;
  const { data: skins } = useQuery(skinsQuery);
  const hasNew = (isMine: (name: string) => boolean) => skins?.some((skin) => skin.is_new && isMine(skin.name));
  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Collection") })}</title>
      <div className="mb-8 flex flex-col gap-x-8 gap-y-6 sm:flex-row sm:justify-between">
        <div className="min-w-0 flex-1">
          <PageHead title={t("Collection")} />
          <Tabs label={t("Collection")}>
            <Tab to="/collection" active={!onRecords && !onEyes}>
              {t("Skins")}
              {(onRecords || onEyes) && hasNew(isKnown) && <NewDot />}
            </Tab>
            <Tab to={EYES} active={onEyes}>
              {t("Eyes")}
              {!onEyes && hasNew(areEyes) && <NewDot />}
            </Tab>
            <Tab to={RECORDS} active={onRecords}>
              {t("Records")}
            </Tab>
          </Tabs>
          <p className="text-muted-foreground">
            {onRecords ? t("Every ranking that earned a record.") : onEyes ? t("Rare looks for the eyes of Choosy.") : t("Pick what your records look like.")}
          </p>
        </div>
        {onEyes ? <BigMascot className="mx-auto h-32 shrink-0 sm:mx-0 sm:h-28 lg:h-36" /> : !onRecords && <Worn />}
      </div>
      <Outlet />
    </>
  );
}

/** Something to discover on another tab. */
function NewDot() {
  return <span role="img" aria-label={t("New")} className="mb-2 ml-1 inline-block size-2 rounded-full bg-primary" />;
}

/** The records in the skin worn, the one place where they are large enough to see every detail. */
function Worn() {
  const { data: me } = useMe();
  const { data: skins } = useQuery(skinsQuery);
  const worn = wornOf(me?.record_skin);
  const some = worn === ONE_OF_EACH && someOf((skins ?? []).filter((skin) => skin.is_earned).map((skin) => skin.name), RECORD_NAMES.length);
  return (
    <button type="button" aria-label={t("Play {skin}", { skin: titleOfWorn(worn) })} className="group flex shrink-0 justify-center gap-3 self-start sm:gap-5 sm:pt-4 lg:pt-0">
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc
          key={`${worn}.${record}`}
          record={record}
          skin={some ? some[i] : worn}
          arrives={i * 80}
          delay={i * 80}
          clickable
          twinkles
          className="size-[28vw] max-w-32 max-h-32 sm:size-24 lg:size-32"
        />
      ))}
    </button>
  );
}
