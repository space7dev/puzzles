/**
 * Average brightness (0–255) of each cell when a picture is cut into a
 * size×size grid. Draws at 8× resolution and averages each block, which is
 * much less noisy than letting the browser shrink the image in one step.
 * Non-square pictures are center-cropped.
 */
export async function pictureLuminance(src: string, size: number): Promise<number[]> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = 8;
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * scale;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Image processing unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const result = Array(size * size).fill(0);
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      const luminance = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      result[Math.floor(y / scale) * size + Math.floor(x / scale)] += luminance;
    }
  return result.map((sum) => sum / (scale * scale));
}
