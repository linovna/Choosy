import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BanIcon, EllipsisIcon, FlagIcon, UserMinusIcon } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SwitchField } from "@/components/ui/switch";
import { api, type Person, type ReportReason } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { blockedQuery, useFriendsMutation } from "@choosy/shared/queries";
import { REPORT_REASONS } from "@choosy/shared/report";

/** What is rarely done to someone: it stays out of sight, behind three dots. */
export function ProfileMenu({ person, isFriend }: { person: Person; isFriend: boolean }) {
  const [asking, setAsking] = useState<"remove" | "block" | "report" | null>(null);
  const remove = useFriendsMutation(api.removeFriend);
  const block = useBlock(person);
  const dialog = (name: typeof asking) => ({ open: asking === name, onOpenChange: (open: boolean) => setAsking(open ? name : null) });
  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" aria-label={t("More")} data-tip={t("More")} className="max-sm:-mr-2.5 sm:-my-2" />}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          {isFriend && (
            <MenuItem
              onClick={() => {
                remove.reset();
                setAsking("remove");
              }}
            >
              <UserMinusIcon /> {t("Remove friend")}
            </MenuItem>
          )}
          <MenuItem
            onClick={() => {
              block.reset();
              setAsking("block");
            }}
          >
            <BanIcon /> {t("Block")}
          </MenuItem>
          <MenuItem destructive onClick={() => setAsking("report")}>
            <FlagIcon /> {t("Report")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        {...dialog("remove")}
        title={t("Remove {name}?", { name: person.username })}
        description={t("The rankings you already share stay shared.")}
        confirmLabel={t("Remove")}
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate(person.user_id, { onSuccess: () => setAsking(null) })}
      />
      <ConfirmDialog
        {...dialog("block")}
        title={t("Block {name}?", { name: person.username })}
        description={t(
          isFriend
            ? "You will no longer find each other on Choosy, and will no longer be friends. They are not told. You can undo it in your settings."
            : "You will no longer find each other on Choosy. They are not told. You can undo it in your settings.",
        )}
        confirmLabel={t("Block")}
        busy={block.isPending}
        error={block.error?.message}
        onConfirm={() => block.mutate()}
      />
      <Dialog {...dialog("report")} title={t("Report {name}", { name: person.username })} description={t("They will not know. What is wrong?")}>
        <ReportForm person={person} onDone={() => setAsking(null)} />
      </Dialog>
    </>
  );
}

/** Then leaves their profile, which no longer exists for me. */
function useBlock(person: Person) {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api.block(person.code),
    onSuccess: async () => {
      toast.success(t("{name} is blocked", { name: person.username }));
      await navigate("/friends", { replace: true });
      client.removeQueries({ queryKey: ["profile", person.code] });
      // They may be in any list: friends, suggestions, rankings, the map.
      void client.invalidateQueries();
    },
  });
}

/** Mounted with the dialog only: nothing of it stays after closing. */
function ReportForm({ person, onDone }: { person: Person; onDone: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [blocksToo, setBlocksToo] = useState(false);
  const block = useBlock(person);
  const report = useMutation({
    mutationFn: (reason: ReportReason) => api.report({ code: person.code, reason, details }),
    onSuccess: () => {
      if (blocksToo) return block.mutate();
      toast.success(t("Thank you, we will look into it"));
      onDone();
    },
  });
  const error = report.error ?? block.error;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // Already sent when only the blocking failed: the report would be the same.
        if (reason && !report.isPending && !block.isPending) report.mutate(reason);
      }}
      className="flex flex-col gap-5"
    >
      <RadioGroup aria-label={t("What is wrong?")} value={reason} onValueChange={(value) => setReason(value as ReportReason)} className="-mx-3 flex flex-col">
        {(Object.keys(REPORT_REASONS) as ReportReason[]).map((value) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-foreground/10">
            <Radio.Root
              value={value}
              className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-muted-foreground transition-colors data-checked:border-primary-text"
            >
              <Radio.Indicator className="size-2.5 rounded-full bg-primary-text" />
            </Radio.Root>
            {t(REPORT_REASONS[value])}
          </label>
        ))}
      </RadioGroup>
      <Field label={t("Details, if they help")} value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} autoComplete="off" />
      <SwitchField label={t("Block {name} too", { name: person.username })} checked={blocksToo} onCheckedChange={setBlocksToo} />
      {error && <ErrorText>{error.message}</ErrorText>}
      <DialogFooter>
        <Button type="submit" busy={report.isPending || block.isPending} disabled={!reason}>
          {t("Send")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** In the settings. Nothing shows without anyone blocked. */
export function BlockedPeople() {
  const client = useQueryClient();
  const { data: people } = useQuery(blockedQuery);
  const unblock = useMutation({
    mutationFn: (person: Person) => api.unblock(person.user_id),
    onSuccess: (_, person) => {
      client.setQueryData(blockedQuery.queryKey, (list) => list?.filter((p) => p.user_id !== person.user_id));
      void client.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });
  if (!people?.length) return null;
  return (
    <div>
      <h3 className="font-sans text-sm font-medium tracking-normal">{t("Blocked")}</h3>
      <ul aria-label={t("Blocked")} className="mt-1 max-h-80 overflow-y-auto">
        {people.map((person) => (
          <li key={person.user_id} className="flex items-center gap-3 py-2">
            <Avatar person={person} className="size-10" />
            <span className="min-w-0 flex-1 truncate font-medium">{person.username}</span>
            <Button
              variant="secondary"
              size="sm"
              aria-label={t("Unblock {name}", { name: person.username })}
              busy={unblock.isPending && unblock.variables.user_id === person.user_id}
              onClick={() => unblock.mutate(person)}
            >
              {t("Unblock")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
