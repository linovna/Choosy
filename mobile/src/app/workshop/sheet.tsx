import { Stack, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { SHEET } from "@/design/sheet";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

export default function Sheet() {
  const router = useRouter();
  return (
    <View style={styles.sheet}>
      <Stack.Screen options={SHEET} />
      <Words kind="heading">A sheet</Words>
      <Words>As high as what it holds. It goes with a swipe down.</Words>
      <Button title="Close" onPress={router.back} />
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { padding: SIDE, paddingTop: 34, paddingBottom: 40, gap: 14 } });
