export function GardenHelp() {
  return (
    <>
      <h2>
        Plant with care.
        <br />
        One flower in every place.
      </h2>
      <ol>
        <li>
          Plant exactly one flower in every <strong>row</strong>, every{" "}
          <strong>column</strong> and every coloured <strong>garden bed</strong>.
        </li>
        <li>
          Flowers need room: no two may <strong>touch</strong>, not even
          corner to corner.
        </li>
        <li>
          Tap a cell once to cross it out (no flower can go there), twice to
          plant a flower, and a third time to clear it. Drag across cells to
          cross out several at once.
        </li>
        <li>
          Turn on <strong>Show blocked cells</strong> to dot the cells your
          flowers already rule out. Flowers that break a rule turn red.
        </li>
      </ol>
      <p>
        Every garden has exactly one answer and can be solved by logic alone.
        A good start: a bed that fits in a single row means no other flower
        can go in that row. Keyboard: arrows move, Enter or Space cycles a
        cell, X crosses, F plants, Delete clears, Ctrl+Z undoes. A hint takes
        back a wrong flower, uncovers a crossed-out answer, or plants the next
        flower. Progress is saved on this device.
      </p>
    </>
  );
}
