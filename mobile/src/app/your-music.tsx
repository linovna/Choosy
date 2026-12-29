import { t } from "@choosy/shared/i18n";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { colors } from "@/design/theme";
import { FIRST_SONGS } from "@/first/first-line";
import { Slide, SLIDE_FOOT } from "@/first/intro";
import { beSomeone } from "@/music/bring";
import { goHome } from "@/pages/go-home";

/** Asked once of someone new, alone on its page: beside a wall of albums, nobody saw that their own music could come. */
export default function YourMusic() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const bring = useMutation({
    mutationFn: beSomeone,
    onSuccess: () => {
      goHome(router);
      router.push("/deezer");
    },
    onError: ({ message }) => say(message),
  });
  return (
    <View style={[styles.all, { paddingTop: top, paddingBottom: Math.max(bottom, 12) }]}>
      <Slide
        title={t("Is your music on Deezer?")}
        words={t("Bring your playlists and your albums in one go. Your profile and your playlists have to be public: Choosy cannot see what is private.")}
        picture={<Bringing />}
      />
      <View style={SLIDE_FOOT}>
        <Button title={t("Yes, bring my music")} icon="deezer" isBusy={bring.isPending} onPress={() => bring.mutate()} />
        <View style={styles.between} />
        <Button title={t("No, pick albums")} kind="calm" isOff={bring.isPending} onPress={() => router.push({ pathname: "/by-heart", params: { asked: "yes" } })} />
      </View>
    </View>
  );
}

function Bringing() {
  const [left, right] = [FIRST_SONGS[0]!, FIRST_SONGS[4]!];
  return (
    <View style={styles.picture}>
      <Cover url={left.cover} size={128} corner={14} style={styles.left} />
      <Cover url={right.cover} size={128} corner={14} style={styles.right} />
      <View style={styles.logo}>
        <Icon name="deezer" size={46} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  between: { height: 8 },
  picture: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  left: { opacity: 0.55, transform: [{ rotate: "-7deg" }] },
  right: { opacity: 0.55, marginLeft: 6, transform: [{ rotate: "7deg" }] },
  logo: { position: "absolute", width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple, borderWidth: 5, borderColor: colors.page },
});
