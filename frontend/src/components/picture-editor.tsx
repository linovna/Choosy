import { CheckIcon, CopyIcon, createLucideIcon, DicesIcon, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { PixelAvatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { COLOURINGS, MOTIFS } from "@choosy/shared/account-picture";
import { t } from "@choosy/shared/i18n";
import { MOTIF_NAMES, PALETTE_NAMES, PALETTES, randomDesign } from "@choosy/shared/pixel-avatar";
import type { useDrawing } from "@choosy/shared/use-drawing";

/** A sheet on a clipboard, as in the app. */
const PasteIcon = createLucideIcon("paste", [
  ["path", { d: "M7.5 5H6a2 2 0 0 0-2 2v10.5a2 2 0 0 0 2 2h2.5M14.5 5H16a2 2 0 0 1 2 2v.8", key: "board" }],
  ["rect", { x: 7.5, y: 3, width: 7, height: 4, rx: 1.5, key: "clip" }],
  ["rect", { x: 11.5, y: 10.8, width: 9, height: 10.2, rx: 2.2, key: "sheet" }],
]);

/** The picture in large, and everything that changes it. */
export function PictureEditor({ drawing: { design, code, draw, said, copied, paste } }: { drawing: ReturnType<typeof useDrawing> }) {
  const copy = () => navigator.clipboard.writeText(code).then(copied, () => undefined);
  const bringBack = async () => paste(await navigator.clipboard.readText().catch(() => null));
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <PixelAvatar design={design} className="size-32" />
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => draw(randomDesign())}>
            <DicesIcon /> {t("Surprise me")}
          </Button>
          <Little icon={CopyIcon} label={t("Copy the code")} said={said?.by === "copy" ? said : null} onClick={() => void copy()} />
          <Little icon={PasteIcon} label={t("Paste a code")} said={said?.by === "paste" ? said : null} onClick={() => void bringBack()} />
        </div>
      </div>

      <Choices legend={t("Pattern")} className="grid-cols-5 sm:grid-cols-10">
        {MOTIF_NAMES.map((motif) => (
          <Choice key={motif} name="motif" label={t(MOTIFS[motif])} checked={design.motif === motif} onChange={() => draw({ motif })}>
            <PixelAvatar design={{ ...design, motif }} className="size-full" />
          </Choice>
        ))}
      </Choices>
      <Choices legend={t("Colours")} className="grid-cols-7 sm:grid-cols-9">
        {PALETTE_NAMES.map((palette) => (
          <Choice key={palette} name="palette" label={t(COLOURINGS[palette])} checked={design.palette === palette} onChange={() => draw({ palette })}>
            <span className="block size-full rounded-full" style={{ background: `linear-gradient(135deg, ${stripes(PALETTES[palette])})` }} />
          </Choice>
        ))}
      </Choices>
    </div>
  );
}

/** What it did shows in a bubble over it, from its right edge: a long one stays on a phone. */
function Little({ icon: Icon, label, said, onClick }: { icon: LucideIcon; label: string; said: ReturnType<typeof useDrawing>["said"]; onClick: () => void }) {
  return (
    <div className="relative">
      <Button variant="secondary" size="icon-sm" aria-label={label} data-tip={said ? undefined : label} onClick={onClick}>
        {said?.isDone ? <CheckIcon /> : <Icon />}
      </Button>
      <div role="status" className="pointer-events-none absolute right-0 bottom-full z-10 mb-2.5">
        {said && (
          <p className="relative rounded-xl bg-foreground px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-page after:absolute after:right-2.75 after:-bottom-1 after:size-2.5 after:rotate-45 after:rounded-[2px] after:bg-foreground">
            {said.by === "copy" && <span className="sr-only">{t("Copied")} </span>}
            {said.text}
          </p>
        )}
      </div>
    </div>
  );
}

/** The colours side by side, without a gradient between them. */
const stripes = (colors: readonly string[]) =>
  colors.map((color, i) => `${color} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`).join(", ");

function Choices({ legend, className, children }: { legend: string; className: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">{legend}</legend>
      <div className={`grid gap-1 sm:gap-2 ${className}`}>{children}</div>
    </fieldset>
  );
}

function Choice({ label, children, ...input }: { label: string; children: ReactNode } & Pick<ComponentProps<"input">, "name" | "checked" | "onChange">) {
  return (
    <label
      data-tip={label[0]!.toUpperCase() + label.slice(1)}
      className="aspect-square cursor-pointer rounded-full p-0.5 ring-2 ring-transparent transition hover:ring-foreground/30 has-checked:ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
    >
      <input type="radio" aria-label={label} className="sr-only" {...input} />
      {children}
    </label>
  );
}
