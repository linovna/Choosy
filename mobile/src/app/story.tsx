import { t } from "@choosy/shared/i18n";
import { inviteLinkQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Share, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Halves } from "@/design/halves";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { linkTo } from "@/invite/link";
import { goBack } from "@/pages/go-home";
import { drawStory } from "@/story/draw";
import { storyShown } from "@/story/show";

/** An image made from what one was looking at, for a story: choose which, then one button. */
export default function StoryScreen() {
  const [shown] = useState(storyShown);
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const [name, setName] = useState(shown?.stories[0]?.name);
  const story = shown?.stories.find((s) => s.name === name);
  const { data: image, error } = useQuery({
    queryKey: ["story", story?.name, story?.key],
    queryFn: () => drawStory(story!),
    enabled: story !== undefined,
    staleTime: Infinity,
    retry: false,
  });
  const link = useLink(shown?.leadsTo);
  const [isCopied, setCopied] = useState(false);
  if (!shown || !story) return <Redirect href="/" />;

  const share = async () => {
    if (!image || !link) return;
    setCopied(await Clipboard.setStringAsync(link).catch(() => false));
    // Closed without choosing anything, nothing happened.
    await Share.share({ url: image }).catch(() => undefined);
  };
  return (
    <View style={styles.all}>
    <View style={[styles.inside, inRoom, { paddingTop: top + 6, paddingBottom: Math.max(bottom, 16) }]}>
      <View style={styles.head}>
        <GlassButtons buttons={[{ icon: "cross", label: t("Close"), onPress: () => goBack(router) }]} />
        <Words kind="strong" accessibilityRole="header" style={styles.title}>
          {t("Your story")}
        </Words>
        <View style={styles.balance} />
      </View>
      {shown.stories.length > 1 && <Halves among={Object.fromEntries(shown.stories.map((s) => [s.name, s.label]))} value={story.name} onChange={setName} />}
      <View style={styles.middle}>
        {error ? (
          <Words style={styles.center}>{t("This image could not be drawn.")}</Words>
        ) : image ? (
          <Image source={image} cachePolicy="none" accessible accessibilityLabel={story.alt} transition={180} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.coming]}>
            <ActivityIndicator color={colors.quiet} />
          </View>
        )}
      </View>
      <View style={styles.low}>
        <Words kind="small" quiet style={styles.center}>
          {isCopied ? t("Your link is copied. On Instagram, paste it in a Link sticker.") : t("Your link is copied along, to paste in a Link sticker on Instagram.")}
        </Words>
        <Button title={t("Share the image")} isOff={!image || !link} onPress={() => void share()} />
      </View>
    </View>
    </View>
  );
}

/**
 * That of a ranking is its invitation, never with my friendship: anyone may see a story. To the site for a guest, or before there is
 * something to compare.
 */
function useLink(leadsTo: string | number | undefined): string | undefined {
  const { data: me } = useMe();
  const isRanking = typeof leadsTo === "number";
  const { data, error } = useQuery({ ...inviteLinkQuery(isRanking ? leadsTo : 0, false), enabled: isRanking && me?.is_guest === false, retry: false });
  if (!isRanking) return leadsTo;
  if (data) return linkTo(data.token);
  return me?.is_guest || error ? SITE : undefined;
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  inside: { flex: 1, gap: 14 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  title: { textAlign: "center" },
  balance: { width: 44 },
  middle: { flex: 1, minHeight: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: SIDE },
  image: { height: "100%", maxWidth: "100%", aspectRatio: 9 / 16, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  coming: { alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  center: { textAlign: "center" },
  low: { gap: 14, paddingHorizontal: SIDE },
});
