export function SumsHelp() {
  return (
    <>
      <h2>
        Every run adds up.
        <br />
        No digit twice.
      </h2>
      <ol>
        <li>
          Fill every white square with a digit from <strong>1 to 9</strong>.
        </li>
        <li>
          A <strong>run</strong> is a line of white squares across or down. The
          number at its start (top right of the dark square for across, bottom
          left for down) is what its digits <strong>add up to</strong>.
        </li>
        <li>
          No digit appears <strong>twice in a run</strong>.
        </li>
        <li>
          Select a square and tap a number. <strong>Notes</strong> lets you
          pencil in several possibilities.
        </li>
      </ol>
      <p>
        Every puzzle has exactly one answer, and it can be found without
        guessing. A good start: some sums can only be made one way, such as 3
        in two squares (1 and 2), 17 in two (8 and 9), 6 in three (1, 2, 3) or
        24 in three (7, 8, 9). Show combinations lists the ways for the
        selected square. A clue fades when its run is right and turns red when
        it can't add up. Keyboard: arrows move, 1 to 9 enter, N toggles
        notes, Delete erases, Ctrl+Z undoes. Progress is saved on this device.
      </p>
    </>
  );
}
