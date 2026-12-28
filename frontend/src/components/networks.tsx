import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRightIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { FIELD_BOX } from "@/components/ui/field";
import { api, type Socials, type User } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";
import { NETWORKS, type Network } from "@choosy/shared/networks";
import { meQuery } from "@choosy/shared/queries";

function NetworkLogo({ network, className }: { network: Network; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4.5 shrink-0", className)} aria-hidden>
      <path d={network.logo} />
    </svg>
  );
}

/** Where to write to them: the app has no messages of its own. */
export function NetworkLinks({ socials, name, className }: { socials: Socials; name: string; className?: string }) {
  const known = NETWORKS.filter(({ key }) => socials[key]);
  if (known.length === 0) return null;
  return (
    <ul aria-label={t("{name} elsewhere", { name })} className={cn("flex flex-wrap gap-2", className)}>
      {known.map((network) => (
        <li key={network.key} className="max-w-full">
          <a
            href={network.url(socials[network.key]!)}
            target="_blank"
            rel="noreferrer"
            aria-label={`${network.label}: ${socials[network.key]}`}
            data-tip={network.label}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "max-w-full")}
          >
            <NetworkLogo network={network} className="size-4" />
            <span className="truncate">{socials[network.key]}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** A card for each network given, a button for each of the others. Each one is saved on its own. */
export function NetworksField({ user }: { user: User }) {
  const [editing, setEditing] = useState<Network["key"] | null>(null);
  const save = useSaveNetwork();
  const cards = NETWORKS.filter(({ key }) => user[key] || key === editing);
  const others = NETWORKS.filter((network) => !cards.includes(network));
  const edit = (key: Network["key"] | null) => {
    save.reset();
    setEditing(key);
  };
  const remove = ({ key, label }: Network) => {
    const handle = user[key]!;
    edit(null);
    save.mutate(
      { key, handle: "" },
      {
        onSuccess: () => toast.success(t("{network} removed", { network: label }), { action: { label: t("Undo"), onClick: () => save.mutate({ key, handle }) } }),
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {cards.length > 0 && (
        <ul className="flex flex-col gap-2">
          {cards.map((network) => (
            <li key={network.key} className="rounded-2xl bg-muted">
              {network.key === editing ? (
                <HandleForm
                  network={network}
                  handle={user[network.key] ?? ""}
                  busy={save.isPending}
                  error={save.error?.message}
                  onSave={(handle) => save.mutate({ key: network.key, handle }, { onSuccess: () => setEditing(null) })}
                  onCancel={() => edit(null)}
                />
              ) : (
                <div className="flex items-center gap-1 pr-3">
                  <button
                    type="button"
                    aria-label={t("Edit {network}", { network: network.label })}
                    onClick={() => edit(network.key)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl py-2.5 pl-4 text-left"
                  >
                    <NetworkLogo network={network} className="size-5.5" />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{user[network.key]}</span>
                      <span className="block text-sm text-muted-foreground">{network.label}</span>
                    </span>
                  </button>
                  {/* Nothing proves that the name is theirs: one look at the page tells. */}
                  <a
                    href={network.url(user[network.key]!)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("Open {network}", { network: network.label })}
                    data-tip={t("Open the page")}
                    className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                  >
                    <ArrowUpRightIcon aria-hidden />
                  </a>
                  <Button variant="ghost" size="icon-sm" aria-label={t("Remove {name}", { name: network.label })} data-tip={t("Remove")} disabled={save.isPending} onClick={() => remove(network)}>
                    <XIcon aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {others.map((network) => (
            <Button key={network.key} variant="secondary" className="px-4" aria-label={t("Add {name}", { name: network.label })} onClick={() => edit(network.key)}>
              <NetworkLogo network={network} />
              {network.label}
              <PlusIcon className="text-muted-foreground" aria-hidden />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

interface HandleFormProps {
  network: Network;
  handle: string;
  busy: boolean;
  error?: string;
  onSave: (handle: string) => void;
  onCancel: () => void;
}

function HandleForm({ network, handle, busy, error, onSave, onCancel }: HandleFormProps) {
  const [typed, setTyped] = useState(handle);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (typed.trim() === handle) onCancel();
        else onSave(typed);
      }}
      onKeyDown={(event) => event.key === "Escape" && onCancel()}
      className="flex flex-col gap-2 py-2.5 pr-3 pl-4"
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        <NetworkLogo network={network} className="mr-1.5 size-5.5" />
        <input
          aria-label={network.label}
          name={network.key}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={t("username, or the address of your page")}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          required={!handle}
          autoFocus
          className={cn(FIELD_BOX, "w-auto min-w-52 flex-1 placeholder:text-muted-foreground focus:border-primary-text focus:outline-none")}
        />
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          {t("Cancel")}
        </Button>
        <Button type="submit" size="sm" busy={busy}>
          {t(handle ? "Save" : "Add")}
        </Button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}

function useSaveNetwork() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ key, handle }: { key: Network["key"]; handle: string }) => api.updateMe({ [key]: handle }),
    // As the server read it: an address becomes a name.
    onSuccess: (saved, { key }) => {
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, [key]: saved[key] });
      void client.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
