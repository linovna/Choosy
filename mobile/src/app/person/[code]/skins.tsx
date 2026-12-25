import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Part } from "@/design/part";
import { Over } from "@/pages/over";
import { SkinRow, useTheirSkins } from "@/records/skins";

/** The skins that someone found, each with its feat: a reason to play, once one knows how to get it. */
export default function TheirSkins() {
  const { code } = useLocalSearchParams<"/person/[code]/skins">();
  const { data: profile } = useQuery(profileQuery(code));
  const theirs = useTheirSkins(profile?.hidden === false ? profile.skins : []);
  if (!profile) return <Over>{null}</Over>;
  const { username } = profile.user;
  return (
    <Over title={`${username}${username.endsWith("s") ? "’" : "’s"} skins`}>
      {theirs && theirs.missing.length > 0 && (
        <Part title="You don’t have these yet">
          {theirs.missing.map((skin) => (
            <SkinRow key={skin.name} {...skin} />
          ))}
        </Part>
      )}
      {theirs && theirs.both.length > 0 && (
        <Part title="You both have these">
          {theirs.both.map((skin) => (
            <SkinRow key={skin.name} {...skin} />
          ))}
        </Part>
      )}
    </Over>
  );
}
