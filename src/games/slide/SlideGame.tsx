import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, Crop, Shuffle, Trash2 } from "lucide-react";
import { PlayPreferences } from "../../components/PlayPreferences";
import { ImageCropper } from "./ImageCropper";
import { ImageLibrary } from "./ImageLibrary";
import { PuzzleSettings } from "./PuzzleSettings";
import { PuzzleStage } from "./PuzzleStage";
import { usePuzzle } from "./usePuzzle";
import { starterImages } from "../../data/images";
import { loadSlideSession, SLIDE_SAVE_KEY, slideVariant } from "./storage";
import { SlideDaily } from "./SlideDaily";
import { solveOf, useRecordSolve } from "../../hooks/useRecordSolve";
import { useAutosave } from "../../hooks/useAutosave";
import { useLoadedSave } from "../../hooks/useLoadedSave";
import { usePuzzleSound } from "../../hooks/usePuzzleSound";
import { removeImage, saveImages, saveRecord } from "../../lib/storage";
import type { GameProps } from "../../types/game";
import type { PuzzleImage } from "../../types/puzzle";
import type {
  Difficulty,
  SavedGame,
  SavedSession,
  SlidePuzzleProps,
} from "../../types/session";

const fallbackSession = (): SavedSession => ({ images: starterImages });
const saveGame = (game: SavedGame) => saveRecord(SLIDE_SAVE_KEY, game);

export default function SlideGame({ keyboardBlocked, daily }: GameProps) {
  const loaded = useLoadedSave(loadSlideSession, fallbackSession);
  return loaded ? (
    daily ? (
      <SlideDaily
        saved={loaded.value}
        storageAvailable={loaded.available}
        keyboardBlocked={keyboardBlocked}
      />
    ) : (
    <SlidePuzzle
      saved={loaded.value}
      storageAvailable={loaded.available}
      keyboardBlocked={keyboardBlocked}
    />
    )
  ) : (
    <div className="game-loading" role="status">
      Getting your pictures ready…
    </div>
  );
}

function SlidePuzzle({
  saved,
  storageAvailable,
  keyboardBlocked,
}: SlidePuzzleProps) {
  const [images, setImages] = useState(saved.images);
  const [selected, setSelected] = useState(
    saved.game?.selected ?? saved.images[0].id,
  );
  const [size, setSize] = useState(saved.game?.size ?? 3);
  const [numbers, setNumbers] = useState(saved.game?.numbers ?? false);
  const [difficulty, setDifficulty] = useState<Difficulty>(
    saved.game?.difficulty ?? "medium",
  );
  const [sound, setSound] = useState(saved.game?.sound ?? false);
  const [cropping, setCropping] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [preview, setPreview] = useState(false);
  const image = images.find((image) => image.id === selected)!;
  const puzzle = usePuzzle(
    size,
    selected,
    preview || cropping || keyboardBlocked,
    difficulty,
    saved.game?.puzzle,
  );
  usePuzzleSound(sound, puzzle);
  const game = useMemo<SavedGame>(
    () => ({
      selected,
      size,
      numbers,
      difficulty,
      sound,
      puzzle: {
        tiles: puzzle.tiles,
        moves: puzzle.moves,
        elapsed: puzzle.elapsed,
        status: puzzle.status,
        history: puzzle.history,
        seed: puzzle.seed,
      },
      daily: saved.daily,
    }),
    [
      selected,
      size,
      numbers,
      difficulty,
      sound,
      puzzle.tiles,
      puzzle.moves,
      puzzle.elapsed,
      puzzle.status,
      puzzle.history,
      puzzle.seed,
      saved.daily,
    ],
  );
  useRecordSolve(
    solveOf("slide", puzzle.status === "solved", {
      // Saves from before seeds existed still count, once.
      seed: puzzle.seed ?? 0,
      daily: null,
      time: puzzle.elapsed,
      assisted: false,
      variant: slideVariant(size, difficulty),
    }),
  );
  const imagesFailed = useAutosave(images, saveImages, storageAvailable);
  const gameFailed = useAutosave(
    game,
    useCallback(saveGame, []),
    storageAvailable,
  );
  const saveFailed = imagesFailed || gameFailed;
  function addImages(added: PuzzleImage[]) {
    setImages((previous) => [...previous, ...added]);
    setSelected(added[0].id);
    setCropping(true);
    setPreview(false);
  }
  function shuffle() {
    setPreview(false);
    puzzle.shuffle();
  }
  /** Removes the selected upload (sample pictures stay). Asks twice. */
  function remove() {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    setConfirmRemove(false);
    const index = images.findIndex((item) => item.id === selected);
    const rest = images.filter((item) => item.id !== selected);
    if (!image.custom || !rest.length) return;
    // Started before the library re-saves, so the removal lands first.
    if (storageAvailable) removeImage(selected).catch(() => {});
    setImages(rest);
    setSelected(rest[Math.min(index, rest.length - 1)].id);
    setPreview(false);
  }
  return (
    <div className="workspace slide-workspace">
      <aside className="control-panel">
        <ImageLibrary
          images={images}
          selected={selected}
          onSelect={(id) => {
            setSelected(id);
            setPreview(false);
            setConfirmRemove(false);
          }}
          onUpload={addImages}
        />
        <div className="picture-actions">
          <button className="crop-button" onClick={() => setCropping(true)}>
            <Crop size={15} /> Crop picture
          </button>
          {image.custom && images.length > 1 && (
            <button
              className={`crop-button remove-picture ${confirmRemove ? "confirming" : ""}`}
              onClick={remove}
              onBlur={() => setConfirmRemove(false)}
            >
              <Trash2 size={15} />
              {confirmRemove ? "Really remove?" : "Remove picture"}
            </button>
          )}
        </div>
        <PuzzleSettings
          size={size}
          setSize={(value) => {
            setSize(value);
            setPreview(false);
          }}
          numbers={numbers}
          setNumbers={setNumbers}
        />
        <PlayPreferences
          difficulty={difficulty}
          onDifficulty={setDifficulty}
          sound={sound}
          onSound={setSound}
        />
        <button className="primary-button" onClick={shuffle}>
          <Shuffle size={18} />
          {puzzle.status === "ready" ? "Shuffle & play" : "Start a new shuffle"}
          <ArrowRight size={18} />
        </button>
        <p className="solvable-note">
          <Check size={13} /> Every shuffle has a solution.
        </p>
        <p className="save-note" role="status">
          {saveFailed
            ? "Saving unavailable. Keep this tab open to keep your progress."
            : "Pictures & progress saved on this device."}
        </p>
      </aside>
      <PuzzleStage
        image={image}
        size={size}
        numbers={numbers}
        preview={preview}
        setPreview={setPreview}
        puzzle={puzzle}
        shuffle={shuffle}
        onNext={() => {
          setSelected(
            images[
              (images.findIndex((item) => item.id === selected) + 1) %
                images.length
            ].id,
          );
          setPreview(false);
          if (images.length === 1) puzzle.reset();
        }}
      />
      {cropping && (
        <ImageCropper
          image={image}
          onClose={() => setCropping(false)}
          onSave={(src) => {
            setImages((previous) =>
              previous.map((item) =>
                item.id === selected
                  ? { ...item, originalSrc: item.originalSrc ?? item.src, src }
                  : item,
              ),
            );
            puzzle.reset();
            setPreview(false);
            setCropping(false);
          }}
        />
      )}
    </div>
  );
}
