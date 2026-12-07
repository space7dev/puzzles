export function LightHelp() {
  return (
    <>
      <h2>
        Every square lit.
        <br />
        No lamp in another's light.
      </h2>
      <ol>
        <li>
          Put <strong>lamps</strong> on white squares. A lamp lights its own
          square and every square in a straight line from it, up, down, left
          and right, until a wall.
        </li>
        <li>
          Light <strong>every white square</strong>, but no lamp may shine on
          another lamp.
        </li>
        <li>
          A wall with a <strong>number</strong> has exactly that many lamps on
          the squares right beside it (up, down, left and right). Walls
          without a number can have any.
        </li>
        <li>
          Tap a square once for a lamp, again for a <strong>dot</strong> (a
          note that no lamp goes there), and again to clear it.
        </li>
      </ol>
      <p>
        Every board has exactly one answer, and it can be found without
        guessing. A good start: a 4 has lamps on all four sides, and a 0 has
        none, so dot its sides. Lit squares glow yellow; a red lamp is
        shining on another. Keyboard: arrows move, L places a lamp, X a dot,
        Delete clears, Enter cycles, Ctrl+Z undoes. A hint fixes one square.
        Progress is saved on this device.
      </p>
    </>
  );
}
