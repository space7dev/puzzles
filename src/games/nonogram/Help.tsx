export function NonogramHelp() {
  return (
    <>
      <h2>
        Numbers on the edges.
        <br />
        A picture in the middle.
      </h2>
      <ol>
        <li>
          Each number is a run of filled cells in that row or column, in order,
          with at least one empty cell between runs.
        </li>
        <li>
          Tap or drag along a row or column to fill cells. Use{" "}
          <strong>Cross</strong> mode (or right-drag) to mark cells you know are
          empty.
        </li>
        <li>
          A clue turns pale once its line matches. Fill exactly the right cells
          to finish.
        </li>
        <li>
          Choose <strong>From a picture</strong> to turn one of your photos into
          a puzzle; the photo appears when you solve it.
        </li>
        <li>
          On a small screen, the magnifier in the top corner zooms in. Drag the
          clues, or use two fingers, to move around.
        </li>
      </ol>
      <p>
        Every puzzle can be solved line by line without guessing; a few cells
        may be shown from the start to make sure of that. Keyboard: arrows move,
        F fills, X crosses, Delete clears, Ctrl+Z undoes.
      </p>
    </>
  );
}
