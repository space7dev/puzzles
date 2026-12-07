export function BridgesHelp() {
  return (
    <>
      <h2>
        Every island its number.
        <br />
        Every island connected.
      </h2>
      <ol>
        <li>
          Each island shows how many <strong>bridges</strong> it needs. Bridges
          run straight along a row or column to the next island.
        </li>
        <li>
          Two islands can share <strong>one or two</strong> bridges, never
          more. Bridges can't <strong>cross</strong> each other or pass over an
          island.
        </li>
        <li>
          The puzzle is solved when every island has exactly its number and
          all the islands are <strong>joined into one group</strong>.
        </li>
        <li>
          Drag from an island toward another to build a bridge; drag again for
          a double, and a third time to take it away. Tapping a bridge does the
          same.
        </li>
      </ol>
      <p>
        Every board has exactly one answer, and it can be found without
        guessing. A good start: an island with an 8 needs two bridges every
        way, and a 1 next to another 1 can't join it, or the pair would be cut
        off. Islands turn green when they have their number. Keyboard: arrows
        move between islands, Shift+arrow builds a bridge that way, Delete
        clears the island's bridges, Ctrl+Z undoes. A hint fixes one bridge.
        Progress is saved on this device.
      </p>
    </>
  );
}
