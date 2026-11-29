export function MinesHelp() {
  return (
    <>
      <h2>
        Every number is a clue.
        <br />
        No guessing required.
      </h2>
      <ol>
        <li>Tap any cell to begin. The first tap is always safe and opens an area.</li>
        <li>
          A number shows how many mines touch that cell, including diagonally.
        </li>
        <li>
          Flag a mine with a right-click, a long press, Flag mode, or the F key.
          Tapping a number whose mines are all flagged opens its other
          neighbours.
        </li>
        <li>Open every safe cell to clear the field.</li>
      </ol>
      <p>
        Every board can be cleared by logic alone. Slipped up? Use{" "}
        <strong>Undo mistake</strong> and carry on. Arrow keys move around;
        Enter or Space opens a cell. Progress is saved on this device.
      </p>
    </>
  );
}
