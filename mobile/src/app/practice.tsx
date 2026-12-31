import { t } from "@choosy/shared/i18n";
import { useLocalSearchParams, useRouter } from "expo-router";
import { lessons } from "@/duel/lessons";
import { Practice } from "@/first/practice";
import { goBack } from "@/pages/go-home";

/** Before the music of someone new, once. `again`: opened to see it once more, from "How it works". */
export default function PracticeScreen() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const router = useRouter();
  return (
    <Practice
      last={again ? t("Done") : t("Bring my music")}
      onDone={() => {
        lessons.practised();
        if (again) goBack(router);
        else router.replace("/your-music");
      }}
    />
  );
}
