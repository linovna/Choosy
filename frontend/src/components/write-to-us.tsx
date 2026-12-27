import { useMutation } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { FIELD_BOX } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { api, MAX_FEEDBACK, type FeedbackKind } from "@choosy/shared/api";
import { CONTACT } from "@choosy/shared/contact";
import { t } from "@choosy/shared/i18n";
import { FEEDBACK, keepIdeaMemory, useIdeaInvitation } from "@choosy/shared/feedback";

const KEY = "choosy_idea_invitation";
const ideaMemory = keepIdeaMemory({ read: () => localStorage.getItem(KEY), write: (text) => localStorage.setItem(KEY, text) });

/** In the settings. */
export function WriteToUs() {
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      {(["idea", "problem"] as const).map((k) => (
        <Button
          key={k}
          variant="secondary"
          onClick={() => {
            setKind(k);
            setOpen(true);
          }}
        >
          {t(FEEDBACK[k].title)}
        </Button>
      ))}
      <WriteDialog kind={kind} open={open} onOpenChange={setOpen} />
    </div>
  );
}

/** One quiet line at the end of something finished, now and then. */
export function IdeaInvitation() {
  const [open, setOpen] = useState(false);
  const isShown = useIdeaInvitation(ideaMemory);
  if (!isShown) return null;
  return (
    <div className="flex items-center gap-1 text-sm text-muted-foreground">
      <button type="button" onClick={() => setOpen(true)} className="cursor-pointer rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline">
        {t("An idea to make Choosy better?")}
      </button>
      <Button variant="ghost" size="icon-sm" aria-label={t("No idea for now")} onClick={ideaMemory.settled}>
        <XIcon />
      </Button>
      <WriteDialog kind="idea" open={open} onOpenChange={setOpen} />
    </div>
  );
}

function WriteDialog({ kind, open, onOpenChange }: { kind: FeedbackKind; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t(FEEDBACK[kind].title)}>
      <WriteForm kind={kind} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function WriteForm({ kind, onDone }: { kind: FeedbackKind; onDone: () => void }) {
  const id = useId();
  const [words, setWords] = useState("");
  const { ask, thanks } = FEEDBACK[kind];
  const send = useMutation({
    mutationFn: () => api.sendFeedback({ kind, words: words.trim() }),
    onSuccess: () => {
      onDone();
      toast.success(t("Thank you"), { description: t(thanks) });
      if (kind === "idea") ideaMemory.settled();
    },
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (words.trim() && !send.isPending) send.mutate();
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {t(ask)}
        </label>
        <textarea
          id={id}
          value={words}
          onChange={(event) => setWords(event.target.value)}
          maxLength={MAX_FEEDBACK}
          autoFocus
          className={cn(FIELD_BOX, "h-36 resize-none py-2.5 focus:border-primary-text focus:outline-none")}
        />
      </div>
      {send.error && <ErrorText>{send.error.message}</ErrorText>}
      <DialogFooter>
        <Button type="submit" busy={send.isPending} disabled={!words.trim()}>
          {t("Send")}
        </Button>
      </DialogFooter>
      {kind === "problem" && CONTACT !== "" && (
        <a href={`mailto:${CONTACT}`} className="self-center rounded-sm text-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">
          {t("Need an answer? Write to {email}", { email: CONTACT })}
        </a>
      )}
    </form>
  );
}
