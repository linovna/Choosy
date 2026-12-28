import { useMutation } from "@tanstack/react-query";
import { DicesIcon, ImageUpIcon, ZoomInIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps, type ReactNode } from "react";
import { Avatar, PixelAvatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { api, type User } from "@choosy/shared/api";
import { cutPhoto, dragged, drawFrame, inside, MAX_ZOOM, openPhoto, WHOLE, type Frame } from "@/lib/photo";
import { COLOURINGS, MOTIFS } from "@choosy/shared/account-picture";
import { t } from "@choosy/shared/i18n";
import { designOf, MOTIF_NAMES, PALETTE_NAMES, PALETTES, randomDesign, writeDesign, type Design } from "@choosy/shared/pixel-avatar";

type Picture = { kind: "current" } | { kind: "drawing" } | { kind: "photo"; photo: HTMLCanvasElement };

/** The picture being made, kept by the dialog that saves it. */
export function usePictureDraft(user: User) {
  const [picture, setPicture] = useState<Picture>({ kind: "current" });
  const [design, setDesign] = useState(() => designOf(user));
  const [frame, setFrame] = useState<Frame>(WHOLE);
  const photo = useMutation({
    mutationFn: openPhoto,
    onSuccess: (photo) => {
      setFrame(WHOLE);
      setPicture({ kind: "photo", photo });
    },
  });
  return {
    picture,
    design,
    frame,
    setFrame,
    opening: photo.isPending,
    error: photo.error,
    changed: picture.kind !== "current",
    draw: (change: Partial<Design>) => {
      photo.reset();
      setDesign((old) => ({ ...old, ...change }));
      setPicture({ kind: "drawing" });
    },
    open: (file: File) => photo.mutate(file),
    save: async () => (picture.kind === "photo" ? api.uploadPhoto(await cutPhoto(picture.photo, frame)) : api.chooseAvatar(writeDesign(design))),
  };
}

/** The picture in large, and everything that changes it. */
export function PictureEditor({ user, draft }: { user: User; draft: ReturnType<typeof usePictureDraft> }) {
  const { picture, design, draw } = draft;
  const file = useRef<HTMLInputElement>(null);
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    // The same file can be chosen again.
    event.target.value = "";
    if (chosen) draft.open(chosen);
  };
  // With a photo, no drawing is the one shown.
  const drawn = picture.kind === "drawing" || (picture.kind === "current" && !user.avatar_url);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        {picture.kind === "photo" ? (
          <PhotoFrame photo={picture.photo} frame={draft.frame} onChange={draft.setFrame} />
        ) : drawn ? (
          <PixelAvatar design={design} className="size-44" />
        ) : (
          <Avatar person={user} className="size-44" />
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => draw(randomDesign())}>
            <DicesIcon /> {t("Surprise me")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => file.current?.click()} busy={draft.opening}>
            <ImageUpIcon /> {t(picture.kind === "photo" ? "Another photo" : "Upload a photo")}
          </Button>
          <input ref={file} type="file" accept="image/*" aria-label={t("Photo")} onChange={onFile} className="hidden" />
        </div>
      </div>

      <Choices legend={t("Pattern")} className="grid-cols-8">
        {MOTIF_NAMES.map((motif) => (
          <Choice key={motif} name="motif" label={t(MOTIFS[motif])} checked={drawn && design.motif === motif} onChange={() => draw({ motif })}>
            <PixelAvatar design={{ ...design, motif }} className="size-full" />
          </Choice>
        ))}
      </Choices>
      <Choices legend={t("Colours")} className="grid-cols-6 sm:grid-cols-12">
        {PALETTE_NAMES.map((palette) => (
          <Choice key={palette} name="palette" label={t(COLOURINGS[palette])} checked={drawn && design.palette === palette} onChange={() => draw({ palette })}>
            <span className="block size-full rounded-full" style={{ background: `linear-gradient(135deg, ${stripes(PALETTES[palette])})` }} />
          </Choice>
        ))}
      </Choices>
      {draft.error && <ErrorText>{draft.error.message}</ErrorText>}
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
        aria-label={t("Your photo. Drag it, or use the arrow keys, to choose what is seen.")}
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
          label={t("Zoom")}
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
