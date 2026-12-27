import { t } from "@choosy/shared/i18n";
import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Missing } from "@/design/missing";
import { Part } from "@/design/part";
import { Over } from "@/pages/over";
import { SkinRow, useTheirSkins } from "@/records/skins";

/** The skins that someone found, each with its feat: a reason to play, once one knows how to get it. */
export default function TheirSkins() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const asked = useQuery(profileQuery(code));
  const profile = asked.data;
  const theirs = useTheirSkins(profile?.hidden === false ? profile.skins : []);
  if (!profile) return <Over><Missing of={[asked]} /></Over>;
  const { username } = profile.user;
  return (
    <Over title={t(username.endsWith("s") ? "{name}’ skins" : "{name}’s skins", { name: username })}>
      {theirs && theirs.missing.length > 0 && (
        <Part title={t("You don’t have these yet")}>
          {theirs.missing.map((skin) => (
            <SkinRow key={skin.name} {...skin} />
          ))}
        </Part>
      )}
      {theirs && theirs.both.length > 0 && (
        <Part title={t("You both have these")}>
          {theirs.both.map((skin) => (
            <SkinRow key={skin.name} {...skin} />
          ))}
        </Part>
      )}
    </Over>
  );
}
