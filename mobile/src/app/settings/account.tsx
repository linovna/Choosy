import { HIDDEN_BY_APPLE, isHiddenByApple } from "@choosy/shared/account";
import { t } from "@choosy/shared/i18n";
import { NETWORKS } from "@choosy/shared/networks";
import { useMe } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { MyPicture } from "@/account/my-picture";
import { Group, Line } from "@/design/group";
import { colors } from "@/design/theme";
import { Over } from "@/pages/over";

/** Who I am here, how I sign in, and where else I am found: each has its own sheet. */
export default function Account() {
  const router = useRouter();
  const { data: me } = useMe();
  if (!me) return null;
  return (
    <Over title={t("My account")}>
      <View style={styles.picture}>
        <MyPicture me={me} size={112} />
      </View>
      <Group>
        <Line title={t("Name")} value={me.username} onPress={() => router.push("/settings/name")} />
        <Line title={t("Email")} value={isHiddenByApple(me.email) ? t(HIDDEN_BY_APPLE) : me.email} onPress={() => router.push("/settings/email")} />
        <Line title={t("Password")} detail={me.has_password === false ? t("None: you sign in with Apple") : undefined} onPress={() => router.push("/settings/password")} />
      </Group>
      <Group title={t("Where to write to me")} note={t("Whoever can see your profile sees these too, and can write to you there.")} hasIcons>
        {NETWORKS.map(({ key, label, logo }) => (
          <Line
            key={key}
            before={
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d={logo} fill={colors.text} />
              </Svg>
            }
            title={label}
            value={me[key] ?? t("Add")}
            onPress={() => router.push({ pathname: "/settings/network", params: { key } })}
          />
        ))}
      </Group>
      <Group>
        <Line title={t("Delete my account")} isDangerous isDeed onPress={() => router.push("/settings/delete")} />
      </Group>
    </Over>
  );
}

const styles = StyleSheet.create({ picture: { alignItems: "center", paddingTop: 8, paddingBottom: 28 } });
