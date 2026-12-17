import { useMutation } from "@tanstack/react-query";
import { DicesIcon, ImageUpIcon, PencilIcon, ZoomInIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar, PixelAvatar } from "@/components/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { api, type User } from "@/lib/api";
import { cn } from "@/lib/cn";
import { cutPhoto, dragged, drawFrame, inside, MAX_ZOOM, openPhoto, WHOLE, type Frame } from "@/lib/photo";
import { designOf, MOTIF_NAMES, PALETTE_NAMES, PALETTES, randomDesign, writeDesign, type Design } from "@/lib/pixel-avatar";
import { useProfileMutation } from "@/lib/queries";

/** The avatar of the person signed in, which opens the dialog that changes it. `labelled`: says so in words, where there is room. */
export function EditableAvatar({ user, labelled, className }: { user: User; labelled?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was left without saving.
  const [openings, setOpenings] = useState(0);
  return (
    <>
      <button
        type="button"
        aria-label="Edit picture"
        onClick={() => {
          setOpenings((n) => n + 1);
          setOpen(true);
        }}
        className={cn("group relative w-fit shrink-0", labelled ? "flex flex-col items-center gap-3 rounded-full sm:rounded-3xl" : "self-start rounded-full")}
      >
        <Avatar person={user} className={className} />
        {labelled && (
          <span className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "group-hover:bg-foreground/15 max-sm:hidden")}>
            <PencilIcon aria-hidden /> Edit picture
          </span>
        )}
        <span
          className={cn(
            "absolute right-0 bottom-0 grid size-[28%] min-h-7 min-w-7 place-items-center rounded-full bg-elevated ring-4 transition-colors group-hover:bg-foreground group-hover:text-page",
            labelled ? "ring-card sm:hidden" : "ring-page",
          )}
          aria-hidden
        >
          <PencilIcon className="size-1/2" />
        </span>
      </button>
      <AvatarDialog key={openings} user={user} open={open} onOpenChange={setOpen} />
    </>
  );
}

type Picture = { kind: "current" } | { kind: "drawing" } | { kind: "photo"; photo: HTMLCanvasElement };

function AvatarDialog({ user, ...dialog }: { user: User; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [picture, setPicture] = useState<Picture>({ kind: "current" });
  const [design, setDesign] = useState(() => designOf(user));
  const [frame, setFrame] = useState<Frame>(WHOLE);
  const file = useRef<HTMLInputElement>(null);
  const open = useMutation({
    mutationFn: openPhoto,
    onSuccess: (photo) => {
      setFrame(WHOLE);
      setPicture({ kind: "photo", photo });
    },
  });
  const save = useProfileMutation(async () =>
    picture.kind === "photo" ? api.uploadPhoto(await cutPhoto(picture.photo, frame)) : api.chooseAvatar(writeDesign(design)),
  );

  const draw = (change: Partial<Design>) => {
    open.reset();
    save.reset();
    setDesign((old) => ({ ...old, ...change }));
    setPicture({ kind: "drawing" });
  };
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    // The same file can be chosen again.
    event.target.value = "";
    save.reset();
    if (chosen) open.mutate(chosen);
  };
  // With a photo, no drawing is the one shown.
  const drawn = picture.kind === "drawing" || (picture.kind === "current" && !user.avatar_url);
  const error = open.error ?? save.error;

  return (
    <Dialog {...dialog} title="Your picture">
      <div className="flex flex-col items-center gap-3">
        {picture.kind === "photo" ? (
          <PhotoFrame photo={picture.photo} frame={frame} onChange={setFrame} />
        ) : drawn ? (
          <PixelAvatar design={design} className="size-44" />
        ) : (
          <Avatar person={user} className="size-44" />
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => draw(randomDesign())}>
            <DicesIcon /> Surprise me
          </Button>
          <Button variant="secondary" size="sm" onClick={() => file.current?.click()} busy={open.isPending}>
            <ImageUpIcon /> {picture.kind === "photo" ? "Another photo" : "Upload a photo"}
          </Button>
          <input ref={file} type="file" accept="image/*" aria-label="Photo" onChange={onFile} className="hidden" />
        </div>
      </div>

      <Choices legend="Pattern" className="grid-cols-8">
        {MOTIF_NAMES.map((motif) => (
          <Choice key={motif} name="motif" label={motif} checked={drawn && design.motif === motif} onChange={() => draw({ motif })}>
            <PixelAvatar design={{ ...design, motif }} className="size-full" />
          </Choice>
        ))}
      </Choices>
      <Choices legend="Colours" className="grid-cols-6 sm:grid-cols-12">
        {PALETTE_NAMES.map((palette) => (
          <Choice key={palette} name="palette" label={palette} checked={drawn && design.palette === palette} onChange={() => draw({ palette })}>
            <span className="block size-full rounded-full" style={{ background: `linear-gradient(135deg, ${stripes(PALETTES[palette])})` }} />
          </Choice>
        ))}
      </Choices>

      {error && <ErrorText>{error.message}</ErrorText>}
      <DialogFooter>
        <Button
          busy={save.isPending}
          disabled={picture.kind === "current"}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => {
                dialog.onOpenChange(false);
                toast.success("Picture saved");
              },
            })
          }
        >
          Save
        </Button>
      </DialogFooter>
    </Dialog>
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
      title={label[0]!.toUpperCase() + label.slice(1)}
      className="aspect-square cursor-pointer rounded-full p-0.5 ring-2 ring-transparent transition hover:ring-foreground/30 has-checked:ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
    >
      <input type="radio" aria-label={label} className="sr-only" {...input} />
      {children}
    </label>
  );
}

/** The photo behind a round window: dragging moves it, the slider brings it closer. */
function PhotoFrame({ photo, frame, onChange }: { photo: HTMLCanvasElement; frame: Frame; onChange: (frame: Frame) => void }) {
  const view = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (view.current) drawFrame(view.current, photo, frame);
  }, [photo, frame]);

  return (
    <>
      <canvas
        ref={view}
        width={352}
        height={352}
        tabIndex={0}
        role="img"
        aria-label="Your photo. Drag it, or use the arrow keys, to choose what is seen."
        className="size-44 cursor-grab touch-none rounded-full active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!last.current) return;
          const { width } = event.currentTarget.getBoundingClientRect();
          onChange(dragged(photo, frame, (event.clientX - last.current.x) / width, (event.clientY - last.current.y) / width));
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        onKeyDown={(event) => {
          const way = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
          if (!way) return;
          event.preventDefault();
          onChange(dragged(photo, frame, way[0]! * 0.05, way[1]! * 0.05));
        }}
      />
      <div className="flex items-center gap-3 text-muted-foreground">
        <ZoomInIcon className="size-4" aria-hidden />
        <Slider
          label="Zoom"
          value={Math.round(frame.zoom * 100)}
          min={100}
          max={MAX_ZOOM * 100}
          onChange={(zoom) => onChange(inside(photo, { ...frame, zoom: zoom / 100 }))}
          className="w-36"
        />
      </div>
    </>
  );
}
