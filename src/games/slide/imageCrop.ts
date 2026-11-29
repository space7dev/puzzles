import type { CropSettings } from "../../types/improvements";
export async function decodeImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
export function cropImage(
  image: HTMLImageElement,
  { x, y, zoom }: CropSettings,
) {
  const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(1200, Math.round(side));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image editor unavailable");
  context.drawImage(
    image,
    ((image.naturalWidth - side) * x) / 100,
    ((image.naturalHeight - side) * y) / 100,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas.toDataURL("image/webp", 0.9);
}
export async function prepareUpload(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = await decodeImage(url);
    const scale = Math.min(
      1,
      1800 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      originalSrc: canvas.toDataURL("image/webp", 0.9),
      src: cropImage(image, { x: 50, y: 50, zoom: 1 }),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
