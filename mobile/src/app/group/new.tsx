import { usePlaylist } from "@choosy/shared/queries";
import { useLocalSearchParams } from "expo-router";
import { Missing } from "@/design/missing";
import { GroupForm } from "@/groups/form";

/** `playlist`: the group is about this music only. */
export default function NewGroup() {
  const { playlist } = useLocalSearchParams<{ playlist?: string }>();
  return playlist ? <About id={Number(playlist)} /> : <GroupForm />;
}

function About({ id }: { id: number }) {
  const asked = usePlaylist(id);
  return asked.data ? <GroupForm about={asked.data} /> : <Missing of={[asked]} />;
}
