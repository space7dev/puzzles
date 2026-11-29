let context: AudioContext | undefined;
export function unlockAudio() {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}
export function playPuzzleSound(solved: boolean) {
  if (!context || context.state !== "running") return;
  const audio = context;
  const notes = solved ? [523.25, 659.25, 783.99, 1046.5] : [440];
  notes.forEach((frequency, index) => {
    const start = audio.currentTime + index * 0.12;
    const duration = solved ? 0.32 : 0.07;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(solved ? 0.07 : 0.04, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  });
}
