import { useMe } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { Over } from "@/pages/over";

const next = <Icon name="next" size={20} color={colors.quiet} />;

/** Who I am here, and how I sign in: each has its own sheet. */
export default function Account() {
  const router = useRouter();
  const { data: me } = useMe();
  if (!me) return null;
  const picture = () => router.push("/settings/picture");
  return (
    <Over title="My account">
      <View style={styles.picture}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={picture}>
          <Face person={me} size={112} />
        </Pressable>
        <LittleButton title="Change my picture" kind="calm" onPress={picture} />
      </View>
      <Row title="Name" detail={me.username} after={next} onPress={() => router.push("/settings/name")} />
      <Row title="Email" detail={me.email} after={next} onPress={() => router.push("/settings/email")} />
      <Row title="Password" detail={me.has_password === false ? "None: you sign in with Apple" : "Change it"} after={next} onPress={() => router.push("/settings/password")} />
    </Over>
  );
}

const styles = StyleSheet.create({ picture: { alignItems: "center", gap: 16, paddingTop: 14, paddingBottom: 24 } });
