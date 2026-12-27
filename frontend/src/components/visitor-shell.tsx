import { t } from "@choosy/shared/i18n";
import { Link, Outlet, ScrollRestoration } from "react-router";
import { Logo } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

/** Around a page that can be read without an account. */
export function VisitorShell() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
        <Link to="/">
          <Logo />
        </Link>
        <Link to="/" className={buttonVariants({ variant: "secondary" })}>
          {t("Try Choosy")}
        </Link>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-8">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
