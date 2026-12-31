import { useMyChange } from "@choosy/shared/changes";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useShell } from "@/components/app-shell";
import { Avatar } from "@/components/avatar";
import { DeleteAccountButton } from "@/components/delete-account";
import { EditAccountButton } from "@/components/edit-account";
import { HowLink, PRIVACY_PATH } from "@/components/how-link";
import { LanguageField } from "@/components/language";
import { NetworksField } from "@/components/networks";
import { PageHead } from "@/components/page-head";
import { BlockedPeople } from "@/components/profile-menu";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/switch";
import { VisibilityField } from "@/components/visibility";
import { WriteToUs } from "@/components/write-to-us";
import type { User } from "@choosy/shared/api";
import { preferences, usePreference } from "@/lib/preferences";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { closesAt, sayOpenUntil } from "@choosy/shared/visibility";
import { signOut } from "@/lib/sign-out";

export function SettingsPage() {
  const { data: me } = useMe();
  const showRatings = usePreference("showRatings");
  const showMargins = usePreference("showMargins");
  const { openSignUp } = useShell();

  return (
    <div className="max-w-2xl">
      <title>{t("{page} · Choosy", { page: t("Settings") })}</title>
      <PageHead title={t("Settings")} />
      <div className="mt-2 flex flex-col gap-5">
        {me?.is_guest && (
          <Section title={t("Keep your rankings")}>
            <p className="text-sm text-muted-foreground">{t("Without an account, they are deleted after a day, or a month if you came by a link from a friend. Signing out loses them too.")}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={openSignUp}>{t("Create an account")}</Button>
              <Button variant="ghost" onClick={signOut}>
                {t("Sign out")}
              </Button>
            </div>
          </Section>
        )}
        {me && !me.is_guest && (
          <>
            <Section title={t("Account")}>
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
                <Avatar person={me} className="size-28" />
                <div className="w-full min-w-0 flex-1 max-sm:text-center">
                  <p className="line-clamp-2 font-display text-2xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-3xl">{me.username}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground sm:text-base" data-tip={me.email}>
                    {me.email}
                  </p>
                </div>
                <EditAccountButton user={me} />
              </div>
            </Section>
            <Section title={t("Where to find you")}>
              <p className="text-sm text-muted-foreground">{t("Whoever can see your profile sees these too, and can write to you there.")}</p>
              <NetworksField user={me} />
            </Section>
            <Section title={t("Privacy")}>
              <Privacy user={me} />
            </Section>
          </>
        )}
        <Section title={t("Rankings")}>
          <SwitchField
            label={t("Show the ratings")}
            description={t("The rating of each song, and what each duel changes. Without them, only the order is left.")}
            checked={showRatings}
            onCheckedChange={(showRatings) => preferences.set({ showRatings })}
          />
          {showRatings && (
            <SwitchField
              label={t("Show the margin of each rating")}
              description={t("1240 ±90: the real rating is almost surely within 90 points. It shrinks as you play.")}
              checked={showMargins}
              onCheckedChange={(showMargins) => preferences.set({ showMargins })}
            />
          )}
        </Section>
        <Section title={t("Language")}>
          <LanguageField />
        </Section>
        <Section title={t("Ideas and help")}>
          <WriteToUs />
        </Section>
        {/* Last and apart: nobody comes for it often, nor should press it by mistake. */}
        {me && !me.is_guest && (
          <div className="flex justify-center">
            <DeleteAccountButton />
          </div>
        )}
        <div className="flex justify-center gap-6">
          <HowLink>{t("How it works")}</HowLink>
          <Link to={PRIVACY_PATH} className="rounded-sm text-xs text-muted-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline">
            {t("Privacy")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-card p-6">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Privacy({ user }: { user: User }) {
  const change = useMyChange();
  const end = closesAt(user);
  return (
    <>
      <VisibilityField value={user.visibility} onChange={(visibility) => change({ visibility })} />
      {/* Opened from the app, to send it to someone. */}
      {end && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <p>{sayOpenUntil(end)}</p>
          <Button variant="ghost" onClick={() => change({ open_hours: 0 })}>{t("Close my page now")}</Button>
        </div>
      )}
      {user.visibility !== "private" && (
        <SwitchField
          label={t("Suggest me to other people")}
          checked={user.is_suggested}
          onCheckedChange={(is_suggested) => change({ is_suggested })}
        />
      )}
      <BlockedPeople />
    </>
  );
}
