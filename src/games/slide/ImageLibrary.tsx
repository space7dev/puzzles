import { useRef, useState } from "react";
import { Check, ImagePlus, Plus } from "lucide-react";
import type { ImageLibraryProps } from "../../types/components";
import { prepareUpload } from "./imageCrop";
import { newId } from "../../lib/rng";
export function ImageLibrary({
  images,
  selected,
  onSelect,
  onUpload,
}: ImageLibraryProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function upload(files: FileList | File[]) {
    setLoading(true);
    setError("");
    const results = await Promise.all(
      Array.from(files).map(async (file) => {
        if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
          return null;
        try {
          const prepared = await prepareUpload(file);
          return {
            id: newId(),
            name: file.name.replace(/\.[^.]+$/, ""),
            location: "Your own little masterpiece",
            ...prepared,
            custom: true,
          };
        } catch {
          return null;
        }
      }),
    );
    const valid = results.filter(
      (image): image is NonNullable<typeof image> => image !== null,
    );
    if (valid.length !== results.length)
      setError(
        "Some files could not be opened. Choose image files under 20 MB.",
      );
    if (valid.length) onUpload(valid);
    setLoading(false);
  }
  return (
    <section className="library">
      <div className="section-heading">
        <h2>Your canvas</h2>
        <span>01</span>
      </div>
      <p>A favorite place. A familiar face. Your puzzle.</p>
      <button
        className="upload-zone"
        disabled={loading}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!loading) void upload(e.dataTransfer.files);
        }}
      >
        <span className="upload-icon">
          <ImagePlus size={22} />
        </span>
        <strong>
          {loading ? "Opening your pictures…" : "Drop your pictures here"}
        </strong>
        <span>
          or <b>browse files</b> to upload
        </span>
        <small>JPG, PNG, WEBP & more · Up to 20 MB each</small>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) void upload(e.target.files);
          e.target.value = "";
        }}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="library-label">
        <span>OR TRY A LITTLE ESCAPE</span>
        <span>{images.length} pictures</span>
      </div>
      <div className="image-options">
        {images.map((image) => (
          <button
            title={image.name}
            aria-label={`Select ${image.name}`}
            aria-pressed={selected === image.id}
            className={`image-option ${selected === image.id ? "selected" : ""}`}
            key={image.id}
            onClick={() => onSelect(image.id)}
          >
            <img src={image.src} alt={image.name} />
            {selected === image.id && (
              <span>
                <Check size={13} />
              </span>
            )}
          </button>
        ))}
        <button
          className="add-image"
          aria-label="Add pictures"
          onClick={() => input.current?.click()}
        >
          <Plus size={23} />
        </button>
      </div>
    </section>
  );
}
