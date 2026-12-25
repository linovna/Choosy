import { useMe } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Face } from "@/design/face";
import type { GlassButton } from "@/design/glass";
import { Row } from "@/design/row";
import { signOut } from "@/device/sign-out";
import { Page } from "@/pages/page";

export function Me() {
  const router = useRouter();
  const { data: me } = useMe();
  const buttons: GlassButton[] = __DEV__ ? [{ icon: "gear", label: "Workshop", onPress: () => router.push("/workshop") }] : [];
  return (
    <Page title="Me" buttons={buttons}>
      {me && <Row before={<Face person={me} size={64} />} title={me.username ?? "Guest"} />}
      <Row title="Sign out" onPress={signOut} />
    </Page>
  );
}
