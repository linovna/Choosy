import type { ReactNode } from "react";
import { BackButton } from "@/components/back-button";
import { CONTACT } from "@choosy/shared/contact";

/** What Choosy knows of people, where it goes and how it ends. It follows what the server does: a new column that says something of someone changes it. */
export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <title>Privacy · Choosy</title>
      <header className="pt-4 pb-10">
        <BackButton />
        <h1 className="mt-2 text-4xl sm:text-5xl">Privacy</h1>
        <p className="mt-4 text-lg text-muted-foreground">Choosy keeps what it needs to rank your music and to compare it with your friends’. No ads, nothing sold, nobody follows you elsewhere.</p>
      </header>
      <div className="flex flex-col gap-12">
        <Section title="What we keep">
          <List>
            <li>Your email address and your password, scrambled so that nobody can read it. Without an account, neither.</li>
            <li>If you sign in with Apple, the number that Apple gives you for Choosy, and the address you choose to share, which may be a hidden one. No password then.</li>
            <li>Your name, your picture without the place where it was taken, and the networks you choose to give.</li>
            <li>Your albums and playlists, each of your duels, your friends and your groups.</li>
            <li>The days when you came. If you link your Deezer profile, its number.</li>
            <li>If you allow notifications, the address that Apple gives to your phone for them, its time difference, so that nothing rings at night, and for two months what you were told, so that nothing is told twice.</li>
          </List>
          <p>
            To know who Choosy is for, we also count how many people come each day from each country, and with which phone or computer. These totals are erased after a year. We count how many times
            Deezer is opened from here too. Nothing says that you are among them.
          </p>
          <p>Your IP address is not kept: a code made from it stays for a day, to stop those who try passwords.</p>
        </Section>
        <Section title="What others see">
          <p>
            Choosy is made to show your taste: by default, anyone with an account sees your page, your rankings, how they changed, and your groups. In the settings, you choose who sees your page: everyone, your friends or nobody. Any ranking can be hidden on its own. Nobody ever sees your email address.
          </p>
          <p>Your rankings also count in the ranking of everyone and on the map of tastes, without your name for those who may not see your page. In a group, the members see your name, even if your page is closed.</p>
        </Section>
        <Section title="Who else is involved">
          <List>
            <li>Vercel runs the site and Neon keeps the data, both in London. Vercel also counts the visits of the site, without cookies.</li>
            <li>Deezer gives the songs, the covers and the previews. Your phone or your browser asks for some of them directly, so Deezer sees its IP address, not who you are.</li>
            <li>Apple carries the notifications of the app. If you sign in with it, Apple knows that you use Choosy, not what you do here.</li>
          </List>
          <p>Nobody else receives anything.</p>
        </Section>
        <Section title="Leaving">
          <p>“Delete my account”, in the settings, erases it at once, with your rankings, your duels, your picture and your friendships. Only totals remain, such as the number of duels played on a day.</p>
          <p>Without an account, what you ranked is erased by itself: after a day on the site, a month if you came by a link, two months without opening the app.</p>
        </Section>
        {CONTACT && (
          <Section title="Your rights">
            <p>
              You can ask to see, correct, take away or erase what we know of you:{" "}
              <a href={`mailto:${CONTACT}`} className="font-semibold text-foreground underline underline-offset-4">
                {CONTACT}
              </a>
              . If our answer does not suit you, the data protection authority of your country can help: in France, the CNIL.
            </p>
          </Section>
        )}
        <p className="text-sm text-muted-foreground">Last changed on December 27, 2026.</p>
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
