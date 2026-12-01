export function CagesHelp() {
  return (
    <>
      <h2>
        A little arithmetic.
        <br />
        One calm solution.
      </h2>
      <ol>
        <li>
          Fill the grid so every row and every column holds each number once:
          1 to 4 on a 4×4 grid, up to 1 to 6 on 6×6.
        </li>
        <li>
          Thick lines mark the <strong>cages</strong>. The small label is the
          cage's target and operation: <strong>7+</strong> means its numbers
          add up to 7, <strong>12×</strong> they multiply to 12,{" "}
          <strong>2−</strong> the two numbers differ by 2, and{" "}
          <strong>3÷</strong> one is three times the other.
        </li>
        <li>
          A number can repeat inside a cage, as long as the repeats aren't in
          the same row or column. One-cell cages are filled in for you.
        </li>
        <li>
          Select a cell, then tap a number or type it. Turn on{" "}
          <strong>Notes</strong> (or press N) to pencil in possibilities.
        </li>
      </ol>
      <p>
        Every puzzle has exactly one solution and can be solved by logic alone,
        with no guessing. Arrow keys move; Delete clears a cell; Ctrl+Z
        undoes. A hint fills the selected cell, fixes a wrong number, or helps
        finish the nearest cage. Progress is saved on this device.
      </p>
    </>
  );
}
