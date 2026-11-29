import assert from "node:assert/strict";
export async function solvePuzzle(page) {
  // Search the 3x3 state space to exercise an actual complete game through the UI.
  const start = (
    await page.evaluate(() => JSON.parse(window.render_game_to_text()))
  ).tiles.join("");
  const target = "123456780";
  const queue = [start];
  const parents = new Map([[start, null]]);
  for (
    let cursor = 0;
    cursor < queue.length && !parents.has(target);
    cursor++
  ) {
    const current = queue[cursor],
      gap = current.indexOf("0");
    const neighbors = [
      gap - 3,
      gap + 3,
      ...(gap % 3 ? [gap - 1] : []),
      ...(gap % 3 < 2 ? [gap + 1] : []),
    ].filter((i) => i >= 0 && i < 9);
    for (const index of neighbors) {
      const next = current.split("");
      [next[gap], next[index]] = [next[index], next[gap]];
      const key = next.join("");
      if (!parents.has(key)) {
        parents.set(key, { previous: current, tile: current[index] });
        queue.push(key);
      }
    }
  }
  const moves = [];
  for (let current = target; current !== start;) {
    const step = parents.get(current);
    assert.ok(step);
    moves.unshift(step.tile);
    current = step.previous;
  }
  for (const tile of moves)
    await page
      .getByRole("button", { name: `Move tile ${tile}`, exact: true })
      .click();
}
