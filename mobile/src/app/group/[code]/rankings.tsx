import type { GroupRanked } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { GROUP_ORDERS, GROUP_PARTS, listedOf, useGroupPodiums, type GroupOrder, type GroupPart, type GroupShown } from "@choosy/shared/group-rankings";
import { t } from "@choosy/shared/i18n";
import { groupQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import kept from "expo-sqlite/kv-store";
import { useState } from "react";
import { Choices } from "@/design/choices";
import { Cover } from "@/design/cover";
import type { Choice } from "@/design/menu";
import { Missing } from "@/design/missing";
import { Row } from "@/design/row";
import { Voices } from "@/groups/podium-card";
import { firstLine, RankingWall } from "@/groups/ranking-wall";
import { KINDS, type Kind } from "@/music/filters";
import { Over } from "@/pages/over";

/** On this phone: whether I look at covers or at lines. */
const VIEW = "group-view";

/** Everything that at least two members of a group rank, looked over as my own music. */
export default function GroupRankings() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const asked = useQuery(groupQuery(code));
  return <Over title={t("Rankings")}>{asked.data ? <Rankings code={code} rankings={asked.data.rankings} /> : <Missing of={[asked]} />}</Over>;
}

function Rankings({ code, rankings }: { code: string; rankings: GroupRanked[] }) {
  const router = useRouter();
  const podiumOf = useGroupPodiums(code);
  const [shown, setShown] = useState<GroupShown>({ order: "shared", kind: null, part: null });
  const [inCovers, setInCovers] = useState(() => kept.getItemSync(VIEW) !== "lines");
  const { order, kind, part } = shown;
  const look = () => {
    kept.setItemSync(VIEW, inCovers ? "lines" : "covers");
    setInCovers(!inCovers);
  };
  const orders = (Object.keys(GROUP_ORDERS) as GroupOrder[]).map((key): Choice => ({ title: t(GROUP_ORDERS[key].label), isOn: key === order, onPress: () => setShown({ ...shown, order: key }) }));
  // What would show nothing is off.
  const parts: Choice[] = [
    { title: t("Everything"), isOn: !kind && !part, onPress: () => setShown({ order, kind: null, part: null }) },
    ...(Object.keys(KINDS) as Kind[]).map((key) => ({
      title: t(KINDS[key]),
      isOn: key === kind,
      isOff: !rankings.some((m) => m.kind === key),
      onPress: () => setShown({ ...shown, kind: key === kind ? null : key, part: null }),
    })),
    ...(Object.keys(GROUP_PARTS) as GroupPart[]).map((key, i) => ({
      title: t(GROUP_PARTS[key].label),
      isOn: key === part,
      isApart: i === 0,
      isOff: !rankings.some((m) => (!kind || m.kind === kind) && GROUP_PARTS[key].has(m)),
      onPress: () => setShown({ ...shown, part: key === part ? null : key }),
    })),
  ];
  const said = [kind && t(KINDS[kind]), part && (kind ? t(GROUP_PARTS[part].label).toLowerCase() : t(GROUP_PARTS[part].label))].filter(Boolean).join(", ") || t("Everything");
  const list = listedOf(rankings, shown);
  return (
    <>
      <Choices
        order={{ title: t(GROUP_ORDERS[order].label), isSet: order !== "shared", choices: orders }}
        parts={{ title: said, isSet: kind !== null || part !== null, choices: parts }}
        inCovers={inCovers}
        onLook={look}
      />
      {inCovers ? (
        <RankingWall code={code} rankings={list} podiumOf={podiumOf} />
      ) : (
        list.map((music) => {
          const { kind, deezer_id: id, title, picture_med, nb_people } = music;
          const podium = podiumOf(music);
          return (
            <Row
              key={`${kind} ${id}`}
              before={<Cover url={picture_med} size={50} corner={4} />}
              title={title}
              detail={firstLine(podium)}
              state={plural(nb_people, "member")}
              after={podium && <Voices people={podium.people} nb={nb_people} />}
              onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })}
            />
          );
        })
      )}
    </>
  );
}
