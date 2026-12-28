import type { ReactNode } from "react";
import { BackButton } from "@/components/back-button";
import { CONTACT } from "@choosy/shared/contact";
import { t } from "@choosy/shared/i18n";

/** What Choosy knows of people, where it goes and how it ends. It follows what the server does: a new column that says something of someone changes it. */
export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <title>{t("{page} · Choosy", { page: t("Privacy") })}</title>
      <header className="pt-4 pb-10">
        <BackButton />
        <h1 className="mt-2 text-4xl sm:text-5xl">{t("Privacy")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{t("Choosy keeps what it needs to rank your music and to compare it with your friends’. No ads, nothing sold, nobody follows you elsewhere.")}</p>
      </header>
      <div className="flex flex-col gap-12">
        <Section title={t("What we keep")}>
          <List>
            <li>{t("Your email address and your password, scrambled so that nobody can read it. Without an account, neither.")}</li>
            <li>{t("If you sign in with Apple, the number that Apple gives you for Choosy, and the address you choose to share, which may be a hidden one. No password then.")}</li>
            <li>{t("Your name, the drawing you chose, the networks you give, and the covers you send, without the place where they were taken.")}</li>
            <li>{t("Your albums and playlists, each of your duels, your friends and your groups.")}</li>
            <li>{t("The suggestions you put away, so that they do not come back.")}</li>
            <li>{t("The ideas and problems you write to us from the settings, with your account and, from the app, its version and the model of your phone. They are erased once handled.")}</li>
            <li>{t("The days when you came. If you link your Deezer profile, its number.")}</li>
            <li>{t("If you allow notifications, the address that Apple gives to your phone for them, its time difference, so that nothing rings at night, and for two months what you were told, so that nothing is told twice.")}</li>
          </List>
          <p>{t("To know who Choosy is for, we also count how many people come each day from each country, and with which phone or computer. These totals are erased after a year. We count how many times Deezer is opened from here too. Nothing says that you are among them.")}</p>
          <p>{t("Your IP address is not kept: a code made from it stays for a day, to stop robots and those who try passwords.")}</p>
        </Section>
        <Section title={t("What others see")}>
          <p>{t("Choosy is made to show your taste: by default, anyone with an account sees your page, your rankings, how they changed, and your groups. In the settings, you choose who sees your page: everyone, your friends or nobody. Any ranking can be hidden on its own. Nobody ever sees your email address.")}</p>
          <p>{t("If you choose your friends or nobody, the others only see your name and your picture, and your rankings no longer count in the ranking of everyone.")}</p>
          <p>{t("Whatever you choose, the rankings you do not hide count in those of your groups, whose members see your name, and on the map of tastes, where you are a dot without a name for those who may not see your page. When you answer a link, you compare your ranking with whoever sent it and the others who answered.")}</p>
        </Section>
        <Section title={t("Who else is involved")}>
          <List>
            <li>{t("Vercel runs the site and Neon keeps the data, both in London. Vercel also counts the visits of the site, without cookies.")}</li>
            <li>{t("Deezer gives the songs, the covers and the previews. Your phone or your browser asks for some of them directly, so Deezer sees its IP address, not who you are.")}</li>
            <li>{t("Apple carries the notifications of the app. If you sign in with it, Apple knows that you use Choosy, not what you do here.")}</li>
          </List>
          <p>{t("Nobody else receives anything.")}</p>
        </Section>
        <Section title={t("Leaving")}>
          <p>{t("“Delete my account”, in the settings, erases it at once, with your rankings, your duels, your picture, your friendships and what you wrote to us. Only totals remain, such as the number of duels played on a day.")}</p>
          <p>{t("Without an account, what you ranked is erased by itself: after a day on the site, a month if you came by a link, two months without opening the app.")}</p>
        </Section>
        {CONTACT && (
          <Section title={t("Your rights")}>
            <p>
              {t("You can ask to see, correct, take away or erase what we know of you: {address}. If our answer does not suit you, the data protection authority of your country can help: in France, the CNIL.", {
                address: (
                  <a href={`mailto:${CONTACT}`} className="font-semibold text-foreground underline underline-offset-4">
                    {CONTACT}
                  </a>
                ),
              })}
            </p>
          </Section>
        )}
        <p className="text-sm text-muted-foreground">{t("Last changed on December 27, 2026.")}</p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 leading-relaxed text-muted-foreground">
      <h2 className="text-2xl text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
