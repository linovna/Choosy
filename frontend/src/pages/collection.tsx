import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { Tab, Tabs } from "@/components/ui/tabs";
import { skinsQuery } from "@/lib/queries";

const SKINS = "/collection/skins";

/** One's records on the wall, and the skins to dress them with. */
export function CollectionPage() {
  const onSkins = useLocation().pathname === SKINS;
  const { data: skins } = useQuery(skinsQuery);
  return (
    <>
      <title>Collection · Choosy</title>
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6 pb-8">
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
      <Outlet />
    </>
  );
}
