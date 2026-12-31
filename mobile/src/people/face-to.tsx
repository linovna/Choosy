import type { Person } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import { Face } from "@/design/face";

/** Someone, whose page a touch opens: for where the rest leads elsewhere. A guest has no page, and sees that of nobody. */
export function FaceTo({ person, size }: { person: Person; size: number }) {
  const router = useRouter();
  const { data: me } = useMe();
  if (person.is_guest || me?.is_guest !== false || me.user_id === person.user_id) return <Face person={person} size={size} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("See the page of {name}", { name: person.username })}
      hitSlop={6}
      onPress={() => router.push({ pathname: "/person/[code]", params: { code: person.code } })}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      <Face person={person} size={size} />
    </Pressable>
  );
}
