export function DotsHelp() {
  return (
    <>
      <h2>
        Every pair joined.
        <br />
        Every square filled.
      </h2>
      <ol>
        <li>
          Drag from a dot to the other dot of the <strong>same colour and
          number</strong>. Lines go up, down, left and right, never diagonally.
        </li>
        <li>
          Lines can't <strong>cross</strong> or share a square. Drawing over
          another line cuts it back; back off and it returns.
        </li>
        <li>
          The puzzle is solved when every pair is linked and the lines{" "}
          <strong>fill every square</strong> on the board.
        </li>
        <li>
          Drag from a line's end to carry on, drag back along it to rub it
          out, or tap a dot to clear its whole line.
        </li>
      </ol>
      <p>
        Every board has exactly one answer. A good start: a dot in a corner, or a line squeezed along the edge,
        often has only one way to go. Keyboard: arrows move, Enter or Space
        picks up a dot or line end, arrows then draw, Enter again puts it
        down. Delete clears a line, Ctrl+Z undoes. A hint draws one line of
        the answer. Progress is saved on this device.
      </p>
    </>
  );
}
