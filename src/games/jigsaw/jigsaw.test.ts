import { test } from "node:test";
import assert from "node:assert/strict";
import { JIGSAW_LEVELS, SNAP, cutEdges, isCorner, isEdgePiece, landing, layoutFor, piecePath, positionOf, trayGrid } from "./logic";
import { applyHint, dropPiece, hintFor, looseOf, newJigsaw, placedCount, relayout, tidyTray } from "./state";
import { parseJigsawGame, parseSavedJigsaw } from "./storage";

const picture = { id: "mountains", name: "Alpine escape" };

/** The outline's points (curve ends and control points), in the piece's own units. */
function pointsOf(path: string): [number, number][] {
  const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const points: [number, number][] = [];
  for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
  return points;
}

test("pieces interlock: a tab on one side is a hole in its neighbour", () => {
  for (const n of [4, 6, 8]) {
    const edges = cutEdges(n, 99);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const points = pointsOf(piecePath(n, edges, r, c));
        const xs = points.map(([x]) => x);
        const ys = points.map(([, y]) => y);
        assert.ok(Math.min(...xs) >= -0.35 && Math.max(...xs) <= 1.35, "tabs stay small");
        assert.ok(Math.min(...ys) >= -0.35 && Math.max(...ys) <= 1.35);
        // Only the top side can reach above the square, and only with a tab pointing up.
        assert.equal(Math.min(...ys) < 0, r > 0 && edges.horizontal[r][c].sign === -1, `top of ${r},${c}`);
        assert.equal(Math.max(...ys) > 1, r < n - 1 && edges.horizontal[r + 1][c].sign === 1, `bottom of ${r},${c}`);
        assert.equal(Math.min(...xs) < 0, c > 0 && edges.vertical[r][c].sign === -1, `left of ${r},${c}`);
        assert.equal(Math.max(...xs) > 1, c < n - 1 && edges.vertical[r][c + 1].sign === 1, `right of ${r},${c}`);
        // Frame pieces have straight outer sides.
        if (r === 0) assert.ok(ys.every((y) => y >= 0));
        if (c === n - 1) assert.ok(xs.every((x) => x <= 1));
      }
  }
  assert.deepEqual(cutEdges(6, 5), cutEdges(6, 5), "same seed, same cut");
  assert.notDeepEqual(cutEdges(6, 5), cutEdges(6, 6));
  assert.ok(isCorner(0, 4) && isCorner(15, 4) && !isCorner(5, 4));
  assert.ok(isEdgePiece(4, 4) && !isEdgePiece(5, 4));
});

test("layouts keep the tray clear of the board, and pieces land where they're dropped", () => {
  for (const wide of [true, false]) {
    const layout = layoutFor(6, wide);
    const { board, tray, view } = layout;
    assert.ok(wide ? tray.x > board.x + board.w : tray.y > board.y + board.h, "tray beside or below");
    // Near home: snaps in.
    assert.deepEqual(landing(7, 1 + SNAP - 0.01, 1 - SNAP + 0.01, 6, layout), { placed: true, x: 1, y: 1 });
    // Anywhere else: stays exactly where it was let go, on the board, in the gap or in the tray.
    assert.deepEqual(landing(7, 3.2, 4, 6, layout), { placed: false, x: 3.2, y: 4 });
    assert.deepEqual(landing(7, -0.4, 5.3, 6, layout), { placed: false, x: -0.4, y: 5.3 });
    assert.deepEqual(landing(7, tray.x + 1, tray.y + 1.5, 6, layout), { placed: false, x: tray.x + 1, y: tray.y + 1.5 });
    // Far outside: kept in view.
    const far = landing(7, 99, -99, 6, layout);
    assert.deepEqual([far.x, far.y], [view.x + view.w - 1, view.y]);
  }
});

test("small steps can carry a piece between the tray and the board", () => {
  // The keyboard moves pieces a quarter of a piece at a time; nothing may pull them back.
  for (const wide of [true, false]) {
    let game = newJigsaw("medium", 4, picture, wide);
    const layout = layoutFor(6, wide);
    const piece = 20; // row 3, column 2
    const [x0, y0] = positionOf(game.pieces[piece], piece, 6);
    assert.ok(x0 >= layout.tray.x && y0 >= layout.tray.y, "starts in the tray");
    let [x, y] = [x0, y0];
    for (let step = 0; step < 200 && !game.pieces[piece].placed; step++) {
      const [hx, hy] = [2, 3];
      const dx = Math.sign(hx - x) * Math.min(0.25, Math.abs(hx - x));
      const dy = Math.sign(hy - y) * Math.min(0.25, Math.abs(hy - y));
      game = dropPiece(game, piece, x + dx, y + dy);
      [x, y] = positionOf(game.pieces[piece], piece, 6);
    }
    assert.ok(game.pieces[piece].placed, `reached home (${wide ? "wide" : "tall"})`);
  }
});

test("switching layouts carries the tray along", () => {
  let game = newJigsaw("easy", 2, picture, true);
  game = dropPiece(game, 0, 2.5, 1.5); // left on the board
  const tall = relayout(game, false);
  assert.equal(tall.wide, false);
  assert.deepEqual(tall.pieces[0], game.pieces[0], "pieces on the board stay put");
  const { tray } = layoutFor(4, false);
  for (let i = 1; i < 16; i++) {
    const [x, y] = positionOf(tall.pieces[i], i, 4);
    assert.ok(x + 0.5 >= tray.x && x + 0.5 <= tray.x + tray.w && y + 0.5 >= tray.y && y + 0.5 <= tray.y + tray.h, `piece ${i} in the new tray`);
  }
  assert.equal(relayout(tall, false), tall);
  // And back again, to about the same spots.
  const back = relayout(tall, true);
  for (let i = 1; i < 16; i++) {
    assert.ok(Math.abs(back.pieces[i].x - game.pieces[i].x) < 1e-9 && Math.abs(back.pieces[i].y - game.pieces[i].y) < 1e-9);
  }
});

test("a new jigsaw starts as a pile in the tray", () => {
  const game = newJigsaw("medium", 12, picture);
  const { tray } = layoutFor(6, true);
  assert.equal(game.size, JIGSAW_LEVELS.medium);
  assert.equal(game.pieces.length, 36);
  assert.ok(
    game.pieces.every((p) => !p.placed && p.x >= tray.x && p.x <= tray.x + tray.w - 1 && p.y >= tray.y && p.y <= tray.y + tray.h - 1),
  );
  assert.deepEqual([...game.order].sort((a, b) => a - b), [...Array(36).keys()]);
  assert.deepEqual(newJigsaw("medium", 12, picture), game, "same seed, same pile");
  assert.equal(game.pictureId, "mountains");
});

test("dropping, hints, tidying and finishing", () => {
  let game = newJigsaw("easy", 3, picture);
  const { tray } = layoutFor(4, true);
  // A piece dropped at home is placed, and goes on top of the pile.
  game = dropPiece(game, 5, 1.1, 0.9);
  assert.ok(game.pieces[5].placed);
  assert.equal(game.order[game.order.length - 1], 5);
  assert.equal(placedCount(game), 1);
  assert.equal(dropPiece(game, 5, 3, 3), game, "placed pieces stay put");
  // Dropped elsewhere on the board, it waits there.
  game = dropPiece(game, 6, 0, 3);
  assert.deepEqual(game.pieces[6], { placed: false, x: 0, y: 3 });

  // Hints: corners first.
  assert.ok(isCorner(hintFor(game), 4));
  game = applyHint(game);
  assert.equal(game.hints, 1);
  assert.equal(placedCount(game), 2);

  // Tidy: every loose piece back in the tray, edge pieces first, all spots different.
  game = tidyTray(game);
  const loose = looseOf(game);
  assert.ok(loose.every((i) => game.pieces[i].x >= tray.x && game.pieces[i].y >= tray.y));
  const spots = loose.map((i) => `${game.pieces[i].x.toFixed(3)},${game.pieces[i].y.toFixed(3)}`);
  assert.equal(new Set(spots).size, loose.length);
  const edgeFlags = [...loose].sort((a, b) => game.pieces[a].y - game.pieces[b].y || game.pieces[a].x - game.pieces[b].x).map((i) => isEdgePiece(i, 4));
  assert.deepEqual(edgeFlags, [...edgeFlags].sort((a, b) => Number(b) - Number(a)), "edges come first");
  assert.ok(game.pieces[5].placed, "tidying leaves placed pieces alone");

  // Place the rest by hand.
  for (let i = 0; i < 16; i++) game = dropPiece(game, i, i % 4, Math.floor(i / 4));
  assert.equal(game.status, "solved");
  assert.equal(hintFor(game), -1);
  assert.equal(tidyTray(game), game);
});

test("tray spots fit the tray", () => {
  for (const count of [1, 5, 16, 64])
    for (const wide of [true, false]) {
      const { tray } = layoutFor(8, wide);
      const spots = trayGrid(count, tray);
      assert.equal(spots.length, count);
      assert.ok(spots.every(([x, y]) => x >= tray.x && x <= tray.x + tray.w - 1 && y >= tray.y && y <= tray.y + tray.h - 1));
    }
});

test("saves are checked before use", () => {
  const game = dropPiece(newJigsaw("easy", 8, picture, false), 0, 0.1, 0.1);
  assert.deepEqual(parseJigsawGame(JSON.parse(JSON.stringify(game))), game);
  assert.equal(parseJigsawGame({ ...game, size: 5 }), undefined);
  assert.equal(parseJigsawGame({ ...game, pictureId: "" }), undefined);
  assert.equal(parseJigsawGame({ ...game, pieces: game.pieces.slice(1) }), undefined);
  const outside = game.pieces.map((p, i) => (i === 3 ? { placed: false, x: 40, y: 0 } : p));
  assert.equal(parseJigsawGame({ ...game, pieces: outside }), undefined);
  assert.equal(parseJigsawGame({ ...game, wide: "yes" }), undefined);
  // A placed piece is always put back at home; a broken pile order is rebuilt.
  const moved = game.pieces.map((p, i) => (i === 0 ? { ...p, x: 3, y: 3 } : p));
  const fixed = parseJigsawGame({ ...game, pieces: moved, order: [1, 1, 2] })!;
  assert.deepEqual(fixed.pieces[0], { placed: true, x: 0, y: 0 });
  assert.deepEqual(fixed.order, [...Array(16).keys()]);
  // Status follows the pieces.
  assert.equal(parseJigsawGame({ ...game, status: "solved" })!.status, "playing");
  assert.deepEqual(parseSavedJigsaw(undefined).settings, { difficulty: "easy", pictureId: "", sound: false, guide: true });
  assert.equal(parseSavedJigsaw({ version: 1, settings: { guide: "yes" } }).settings.guide, true);
});
