import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cropImage, decodeImage } from "./imageCrop";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import type { CropSettings, ImageCropperProps } from "../../types/improvements";
export function ImageCropper({ image, onSave, onClose }: ImageCropperProps) {
  const [source, setSource] = useState<HTMLImageElement>();
  const [crop, setCrop] = useState<CropSettings>({ x: 50, y: 50, zoom: 1 });
  const [error, setError] = useState("");
  const ref = useDialogFocus(onClose);
  useEffect(() => {
    let active = true;
    decodeImage(image.originalSrc ?? image.src)
      .then((value) => {
        if (active) setSource(value);
      })
      .catch(() => {
        if (active)
          setError("This picture could not be opened. Please choose another.");
      });
    return () => {
      active = false;
    };
  }, [image]);
  const side = source
    ? Math.min(source.naturalWidth, source.naturalHeight) / crop.zoom
    : 1;
  function save() {
    if (!source) return;
    try {
      onSave(cropImage(source, crop));
    } catch {
      setError("Could not crop this image. Please try another picture.");
    }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        ref={ref}
        className="help-modal crop-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Crop picture"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="close-modal"
          aria-label="Close crop editor"
          onClick={onClose}
        >
          <X />
        </button>
        <h2>Find your perfect frame.</h2>
        <p>
          Position and zoom your picture. Applying a crop starts a fresh puzzle.
        </p>
        <div
          className="crop-preview"
          role="img"
          aria-label="Square crop preview"
          style={
            source
              ? {
                  backgroundImage: `url("${source.src}")`,
                  backgroundSize: `${(source.naturalWidth / side) * 100}% ${(source.naturalHeight / side) * 100}%`,
                  backgroundPosition: `${crop.x}% ${crop.y}%`,
                }
              : undefined
          }
        />
        {(["x", "y", "zoom"] as const).map((axis) => (
          <label className="crop-slider" key={axis}>
            {axis === "x"
              ? "Horizontal position"
              : axis === "y"
                ? "Vertical position"
                : "Zoom"}
            <input
              type="range"
              aria-label={
                axis === "x"
                  ? "Horizontal position"
                  : axis === "y"
                    ? "Vertical position"
                    : "Zoom"
              }
              min={axis === "zoom" ? 1 : 0}
              max={axis === "zoom" ? 3 : 100}
              step={axis === "zoom" ? 0.05 : 1}
              value={crop[axis]}
              onChange={(event) =>
                setCrop((previous) => ({
                  ...previous,
                  [axis]: Number(event.target.value),
                }))
              }
            />
          </label>
        ))}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button" disabled={!source} onClick={save}>
          Use this crop
        </button>
      </section>
    </div>
  );
}
