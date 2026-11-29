export function SudokuHelp() {
  return (
    <>
      <h2>
        Nine rows. Nine columns.
        <br />
        One calm solution.
      </h2>
      <ol>
        <li>
          Fill every empty cell so each row, column and 3×3 box contains the
          digits 1 to 9 exactly once.
        </li>
        <li>
          Select a cell, then tap a number or type 1–9. Use the arrow keys to
          move around.
        </li>
        <li>
          Turn on <strong>Notes</strong> (or press N) to pencil in possible
          digits. Placing a digit clears it from notes in the same row, column
          and box.
        </li>
        <li>Fill the last cell correctly to finish the puzzle.</li>
      </ol>
      <p>
        Every puzzle has exactly one solution and can be solved by logic alone,
        with no guessing. Delete or Backspace clears a cell; Ctrl+Z undoes.
        Progress is saved on this device.
      </p>
    </>
  );
}
