import { loadRecord } from "./storage";
import { starterImages } from "../data/images";
import type { PuzzleImage } from "../types/puzzle";

/** A stored picture is usable if it has an id, a name and a local image. */
export const isPicture = (item: unknown): item is PuzzleImage => {
  const picture = item as PuzzleImage | null;
  return Boolean(
    picture &&
      typeof picture.id === "string" &&
      typeof picture.name === "string" &&
      typeof picture.src === "string" &&
      (picture.src.startsWith("/images/") ||
        picture.src.startsWith("data:image/")),
  );
};

/** Valid pictures from a stored list, or the samples if there are none. */
export function picturesFrom(saved: unknown): PuzzleImage[] {
  const pictures = Array.isArray(saved) ? saved.filter(isPicture) : [];
  return pictures.length ? pictures : starterImages;
}

/** The shared picture library (uploaded in the sliding puzzle). */
export const loadPictures = async () => picturesFrom(await loadRecord("images"));
