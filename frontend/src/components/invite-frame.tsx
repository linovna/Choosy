import { LinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/brand";
import { EmptyState } from "@/components/feedback";
import { Halo } from "@/components/halo";
import { buttonVariants } from "@/components/ui/button";
import { Tips } from "@/components/ui/tips";
import { thumbnail } from "@choosy/shared/cover-size";
import { t } from "@choosy/shared/i18n";

/** The pages a link leads to: opened from a message, signed in or not, they have no menu. */
export function InviteFrame({ cover, children }: { cover?: string | null; children?: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Tips />
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={thumbnail(cover ?? null)} opacity={0.35} className="scale-150 saturate-150" />
      </div>
      <header className="px-5 pt-5 sm:px-8 sm:pt-8">
        <Link to="/" className="inline-block">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}

export function LinkGone() {
  return (
    <InviteFrame>
      <EmptyState icon={<LinkIcon />} title={t("This link leads nowhere")} action={<Link to="/" className={buttonVariants()}>{t("Discover Choosy")}</Link>}>
        {t("The ranking it was about is gone.")}
      </EmptyState>
    </InviteFrame>
  );
}
