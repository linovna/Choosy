import { Outlet, useLocation } from "react-router";
import { BackButton } from "@/components/back-button";
import { HOW_PATH, MATHS_PATH, TASTES_PATH } from "@/components/how-link";
import { Tab, Tabs } from "@/components/ui/tabs";
import { t } from "@choosy/shared/i18n";

/** What things mean, then the science behind: of the rankings, and of the tastes of everyone. */
export function HowItWorksLayout() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto max-w-2xl xl:max-w-5xl">
      <header className="pt-4 pb-2">
        <BackButton />
        <h1 className="mt-2 mb-6 text-4xl sm:text-5xl">{t("How it works")}</h1>
        <Tabs label={t("How it works")}>
          <Tab to={HOW_PATH} active={pathname === HOW_PATH}>
            {t("In short")}
          </Tab>
          <Tab to={MATHS_PATH} active={pathname === MATHS_PATH}>
            {t("The maths")}
          </Tab>
          <Tab to={TASTES_PATH} active={pathname === TASTES_PATH}>
            {t("Tastes")}
          </Tab>
        </Tabs>
      </header>
      <Outlet />
    </div>
  );
}
