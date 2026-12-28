import { t } from "@choosy/shared/i18n";
import { OnOff } from "@/design/on-off";

/** Who can join: anyone, or those who are invited. */
export function IsOpen({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return <OnOff title={t("Open to everyone")} detail={value ? t("Anyone can find it.") : t("By invitation only.")} value={value} onChange={onChange} />;
}
