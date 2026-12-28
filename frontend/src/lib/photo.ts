/** Preparing a photo in the browser: whatever its weight, only a small square leaves the device. */

import { t } from "@choosy/shared/i18n";

/** Twice what the server keeps: it draws the image again, smaller. */
const SENT_SIDE = 640;
/** Enough to zoom in. A photo of 50 million pixels would fill the memory of a phone. */
const WORKING_SIDE = 1600;

/** A square of the photo: its centre, in shares of the width and height, and how many times it is enlarged. */
export interface Frame {
  x: number;
  y: number;
  zoom: number;
}

export const WHOLE: Frame = { x: 0.5, y: 0.5, zoom: 1 };
export const MAX_ZOOM = 4;

export async function openPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file).catch(() => Promise.reject(new Error(t("This file can't be opened as an image. Try a JPEG or a PNG."))));
  const scale = Math.min(1, WORKING_SIDE / Math.min(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

type Size = { width: number; height: number };

const sideOf = ({ width, height }: Size, { zoom }: Frame) => Math.min(width, height) / zoom;

/** The closest frame that stays inside the photo. */
export function inside(photo: Size, frame: Frame): Frame {
  const side = sideOf(photo, frame);
  const within = (value: number, length: number) => Math.max(side / 2 / length, Math.min(1 - side / 2 / length, value));
  return { ...frame, x: within(frame.x, photo.width), y: within(frame.y, photo.height) };
}

/** The frame once the photo is dragged: `dx` and `dy` in shares of the window it is seen through. */
export function dragged(photo: Size, frame: Frame, dx: number, dy: number): Frame {
  const side = sideOf(photo, frame);
  return inside(photo, { ...frame, x: frame.x - (dx * side) / photo.width, y: frame.y - (dy * side) / photo.height });
}

export function drawFrame(target: HTMLCanvasElement, photo: HTMLCanvasElement, frame: Frame) {
  const side = sideOf(photo, frame);
  const context = target.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(photo, frame.x * photo.width - side / 2, frame.y * photo.height - side / 2, side, side, 0, 0, target.width, target.height);
}

export function cutPhoto(photo: HTMLCanvasElement, frame: Frame): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(SENT_SIDE, Math.ceil(sideOf(photo, frame)));
  drawFrame(canvas, photo, frame);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(t("This photo can't be prepared. Try another one.")))), "image/jpeg", 0.92),
  );
}
