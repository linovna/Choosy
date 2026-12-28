import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

export default function Sheet() {
  const router = useRouter();
  return (
    <View style={styles.sheet}>
      <Words kind="heading">A sheet</Words>
      <Words>As high as what it holds. It goes with a swipe down.</Words>
      <Button title="Close" onPress={() => goBack(router)} />
    </View>
  );
}

// The system leaves room for its own bar under it.
const styles = StyleSheet.create({ sheet: { padding: SIDE, paddingTop: 34, paddingBottom: 6, gap: 14 } });
