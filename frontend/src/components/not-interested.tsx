import { EllipsisIcon, EyeOffIcon } from "lucide-react";
import { t } from "@choosy/shared/i18n";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";

/** The "…" button of a music that is only suggested. */
export function NotInterested({ title, onPutAway }: { title: string; onPutAway: () => void }) {
  return (
    <Menu>
      <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={t("Options for {title}", { title })}>
        <EllipsisIcon />
      </MenuTrigger>
      <MenuContent>
        <MenuItem onClick={onPutAway}>
          <EyeOffIcon /> {t("Not interested")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
