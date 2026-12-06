import { test } from "node:test";
import assert from "node:assert/strict";
import { JIGSAW_LEVELS, SNAP, cutEdges, isCorner, isEdgePiece, layoutFor, piecePath, positionOf, trayGrid } from "./logic";
import { applyHint, dropPiece, groupOf, hintFor, looseOf, newJigsaw, placedCount, relayout, tidyTray } from "./state";
import type { JigsawGameState } from "../../types/jigsaw";
import { parseJigsawGame, parseSavedJigsaw } from "./storage";

const picture = { id: "mountains", name: "Alpine escape" };

/**
 * A 4×4 jigsaw with every loose piece in one stack at the tray's corner.
 * Pieces in the same spot never fit together (neighbours sit a whole piece
 * apart), so tests can place pieces exactly where they want them.
 */
/** Asserts a loose piece is at (x, y), allowing for rounding. */
function at(piece: { placed: boolean; x: number; y: number }, x: number, y: number, message?: string) {
  assert.equal(piece.placed, false, message);
  assert.ok(Math.abs(piece.x - x) < 1e-9 && Math.abs(piece.y - y) < 1e-9, `${message ?? "position"}: ${piece.x}, ${piece.y} is not ${x}, ${y}`);
}

function stacked(wide = true): JigsawGameState {
  const game = newJigsaw("easy", 3, picture, wide);
  const { tray } = layoutFor(4, wide);
  return { ...game, pieces: game.pieces.map(() => ({ placed: false, x: tray.x, y: tray.y })) };
}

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
    const { board, tray, view } = layoutFor(4, wide);
    assert.ok(wide ? tray.x > board.x + board.w : tray.y > board.y + board.h, "tray beside or below");
    let game = stacked(wide);
    // Near home (piece 7 belongs at column 3, row 1): snaps in.
    game = dropPiece(game, 7, 3 + SNAP - 0.01, 1 - SNAP + 0.01);
    assert.deepEqual(game.pieces[7], { placed: true, x: 3, y: 1 });
    // Anywhere else: stays exactly where it was let go.
    game = dropPiece(game, 5, 2.2, 2.9);
    at(game.pieces[5], 2.2, 2.9);
    game = dropPiece(game, 10, -0.3, 1.7);
    at(game.pieces[10], -0.3, 1.7);
    // Far outside: kept in view.
    game = dropPiece(game, 12, 99, -99);
    at(game.pieces[12], view.x + view.w - 1, view.y);
  }
});

test("neighbours dropped side by side fit together and move as one", () => {
  let game = stacked();
  game = dropPiece(game, 0, 1, 2.5);
  // Piece 1 belongs to the right of piece 0: dropped roughly there, it slides into line.
  game = dropPiece(game, 1, 2 + 0.2, 2.5 - 0.25);
  at(game.pieces[1], 2, 2.5);
  assert.equal(game.groups[1], game.groups[0]);
  assert.deepEqual(groupOf(game, 0).sort(), [0, 1]);
  assert.deepEqual(game.order.slice(-2).sort(), [0, 1], "the new group is on top");
  // Moving either piece moves both.
  game = dropPiece(game, 0, 0.5, 2.8);
  at(game.pieces[1], 1.5, 2.8);
  // Too far out of line: no fit. (Piece 4 belongs below piece 0.)
  game = dropPiece(game, 4, 0.5, 3.8 + SNAP + 0.05);
  assert.notEqual(game.groups[4], game.groups[0]);
  // The wrong side: piece 5 belongs below 1, not to its right.
  game = dropPiece(game, 5, 2.5, 2.8);
  assert.notEqual(game.groups[5], game.groups[0]);
  // A group goes home as soon as one of its pieces is close to home.
  game = dropPiece(game, 1, 1 + 0.2, 0 - 0.1);
  assert.ok(game.pieces[0].placed && game.pieces[1].placed);
  assert.equal(placedCount(game), 2);
});

test("a piece dropped between two others joins both, and groups join groups", () => {
  // The phone layout, for room below the board.
  let game = stacked(false);
  game = dropPiece(game, 0, 1, 2.5);
  game = dropPiece(game, 2, 3, 2.5); // in line with 0, but not its neighbour: stays apart
  assert.notEqual(game.groups[2], game.groups[0]);
  game = dropPiece(game, 1, 2.1, 2.6);
  assert.deepEqual(groupOf(game, 1).sort(), [0, 1, 2]);
  at(game.pieces[1], 2, 2.5);
  // A pair (4 with 8 below it) joins the row: 4 belongs below 0.
  game = dropPiece(game, 4, -0.2, 5);
  game = dropPiece(game, 8, -0.2, 6);
  assert.equal(game.groups[8], game.groups[4]);
  game = dropPiece(game, 4, 1.15, 3.55);
  assert.deepEqual(groupOf(game, 0).sort((a, b) => a - b), [0, 1, 2, 4, 8]);
  at(game.pieces[4], 1, 3.5);
  at(game.pieces[8], 1, 4.5);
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

test("switching layouts carries the tray along, groups and all", () => {
  let game = newJigsaw("easy", 2, picture, true);
  const wideTray = layoutFor(4, true).tray;
  game = { ...game, pieces: game.pieces.map((p, i) => ({ ...p, x: wideTray.x + (i % 2) * 1.5, y: wideTray.y + Math.floor(i / 8) * 2 })) };
  game = dropPiece(game, 0, 2.5, 1.5); // left on the board
  // A pair in the tray.
  game = dropPiece(game, 5, wideTray.x + 0.2, wideTray.y + 1.2);
  game = dropPiece(game, 6, wideTray.x + 1.2, wideTray.y + 1.2);
  assert.equal(game.groups[5], game.groups[6]);
  const tall = relayout(game, false);
  assert.equal(tall.wide, false);
  assert.deepEqual(tall.pieces[0], game.pieces[0], "pieces on the board stay put");
  assert.ok(Math.abs(tall.pieces[6].x - tall.pieces[5].x - 1) < 1e-9 && Math.abs(tall.pieces[6].y - tall.pieces[5].y) < 1e-9, "the pair stays together");
  const { tray } = layoutFor(4, false);
  for (let i = 1; i < 16; i++) {
    const [x, y] = positionOf(tall.pieces[i], i, 4);
    assert.ok(x + 0.5 >= tray.x - 0.5 && x + 0.5 <= tray.x + tray.w + 0.5 && y + 0.5 >= tray.y - 0.5 && y + 0.5 <= tray.y + tray.h + 0.5, `piece ${i} in the new tray`);
  }
  assert.equal(relayout(tall, false), tall);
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

test("hints, tidying and finishing", () => {
  let game = stacked();
  const { tray } = layoutFor(4, true);
  // Two pieces fitted together, and one left lying on the board.
  game = dropPiece(game, 0, 1, 2.5);
  game = dropPiece(game, 1, 2, 2.5);
  game = dropPiece(game, 9, 3, 0.2);

  // Tidy: single pieces back into the tray in rows, edge pieces first; the pair stays put.
  game = tidyTray(game);
  assert.deepEqual([game.pieces[0].x, game.pieces[1].x], [1, 2]);
  const singles = looseOf(game).filter((i) => i > 1);
  assert.ok(singles.every((i) => game.pieces[i].x >= tray.x && game.pieces[i].y >= tray.y));
  const spots = singles.map((i) => `${game.pieces[i].x.toFixed(3)},${game.pieces[i].y.toFixed(3)}`);
  assert.equal(new Set(spots).size, singles.length);
  const edgeFlags = [...singles].sort((a, b) => game.pieces[a].y - game.pieces[b].y || game.pieces[a].x - game.pieces[b].x).map((i) => isEdgePiece(i, 4));
  assert.deepEqual(edgeFlags, [...edgeFlags].sort((a, b) => Number(b) - Number(a)), "edges come first");

  // Hints: corners first, and a piece's whole group goes in with it.
  assert.equal(hintFor(game), 0);
  game = applyHint(game);
  assert.equal(game.hints, 1);
  assert.ok(game.pieces[0].placed && game.pieces[1].placed);
  assert.ok(isCorner(hintFor(game), 4));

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
  // Groups: kept when the pieces really fit together, otherwise every piece goes back to being on its own.
  let joined = stacked();
  joined = dropPiece(joined, 0, 1, 2.5);
  joined = dropPiece(joined, 1, 2, 2.5);
  assert.deepEqual(parseJigsawGame(JSON.parse(JSON.stringify(joined)))!.groups, joined.groups);
  const apart = joined.pieces.map((p, i) => (i === 1 ? { ...p, x: 3 } : p));
  assert.deepEqual(parseJigsawGame({ ...joined, pieces: apart })!.groups, [...Array(16).keys()]);
  const { groups: _groups, ...older } = joined;
  assert.deepEqual(parseJigsawGame(older)!.groups, [...Array(16).keys()], "saves from before groups still load");
  assert.deepEqual(parseSavedJigsaw(undefined).settings, { difficulty: "easy", pictureId: "", sound: false, guide: true });
  assert.equal(parseSavedJigsaw({ version: 1, settings: { guide: "yes" } }).settings.guide, true);
});
