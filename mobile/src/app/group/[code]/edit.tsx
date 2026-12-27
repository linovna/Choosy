import { groupQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Missing } from "@/design/missing";
import { GroupForm } from "@/groups/form";

export default function EditGroup() {
  const asked = useQuery(groupQuery(useLocalSearchParams<{ code: string }>().code));
  return asked.data ? <GroupForm group={asked.data} /> : <Missing of={[asked]} />;
}
