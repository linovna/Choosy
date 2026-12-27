import { t } from "@choosy/shared/i18n";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon } from "@/design/icon";
import { Row } from "@/design/row";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { goBack } from "@/pages/go-home";
import { Plus, Whose } from "@/ranking/whose";
import { whoseListed } from "@/ranking/whose-list";

const FACE = 44;

/** All the rankings of a music, when they are more than its page has room for. */
export default function WhoseRanking() {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const [listed] = useState(whoseListed);
  if (!listed) return <Redirect href="/" />;
  const { versions, shown, onShow, onInvite } = listed;
  const leaveFor = (next: () => void) => {
    feel.touch();
    goBack(router);
    next();
  };
  return (
    // In a view of its own: the sheet of the system takes a scroll view among its first ones for its whole content.
    <View collapsable={false} style={[styles.sheet, { maxHeight: height * 0.8 }]}>
      <Words kind="heading" style={styles.title}>
        {t("Whose ranking?")}
      </Words>
      <ScrollView style={styles.list} alwaysBounceVertical={false}>
        {versions.map((version) => (
          <Row
            key={version.key}
            isTight
            before={<Whose people={version.people} size={FACE} />}
            title={version.name}
            // An answer still to discover is not told here.
            detail={version.toReveal ? t("Answered you") : version.told}
            after={version.key === shown && <Icon name="check" size={22} />}
            state={version.key === shown ? t("Shown now") : undefined}
            onPress={() => leaveFor(() => onShow(version))}
          />
        ))}
        {onInvite && <Row isTight before={<Plus size={FACE} />} title={t("Invite a friend")} onPress={() => leaveFor(onInvite)} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 34, paddingBottom: 6 },
  title: { paddingHorizontal: SIDE, paddingBottom: 8 },
  list: { flexGrow: 0, flexShrink: 1 },
});
