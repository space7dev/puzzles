import { Dropdown } from "./Dropdown";
import { difficultyOptions } from "../data/difficulties";
import { Volume2, VolumeX } from "lucide-react";
import type { PlayPreferencesProps } from "../types/improvements";
import { unlockAudio } from "../lib/puzzleAudio";
export function PlayPreferences({
  difficulty,
  onDifficulty,
  sound,
  onSound,
  label = "Shuffle difficulty",
  note = "Applies to your next shuffle.",
  options = difficultyOptions,
  fixed = false,
}: PlayPreferencesProps) {
  return (
    <section className="play-preferences">
      {!fixed && (
        <>
          <Dropdown
            label={label}
            value={difficulty}
            options={options}
            onChange={onDifficulty}
          />
          <p>{note}</p>
        </>
      )}
      <button
        className="sound-toggle"
        aria-pressed={sound}
        onClick={() => {
          if (!sound) unlockAudio();
          onSound(!sound);
        }}
      >
        {sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound{" "}
        {sound ? "on" : "off"}
      </button>
    </section>
  );
}
