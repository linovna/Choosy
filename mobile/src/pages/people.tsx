import { friendsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { Face } from "@/design/face";
import { Row } from "@/design/row";
import { Page } from "@/pages/page";

export function People() {
  const { data: me } = useMe();
  const { data, refetch, isRefetching } = useQuery({ ...friendsQuery, enabled: me !== undefined && !me.is_guest });
  return (
    <Page title="People" onRefresh={refetch} isRefreshing={isRefetching}>
      {data?.friends.map((person) => <Row key={person.user_id} before={<Face person={person} size={48} />} title={person.username} />)}
    </Page>
  );
}
