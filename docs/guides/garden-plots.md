# Garden Plots

A square garden is divided into coloured beds. Plant exactly one flower in every row, every column and every bed, and give each flower room to grow.

[All guides](README.md)

## Rules

- Plant **one flower in every row**, **one in every column** and **one in every coloured bed**. A 7×7 garden has 7 beds and needs 7 flowers.
- **No two flowers may touch**, not even corner to corner.
- Every garden has exactly one answer, reachable by logic alone.

## Controls

| To... | Do this |
| --- | --- |
| Cross a cell out (no flower here) | Tap once |
| Plant a flower | Tap twice |
| Clear a cell | Tap a third time, or Delete |
| Cross out several cells | Drag across them (one Undo takes the whole drag back) |
| Use the keyboard | Arrows move; Enter or Space cycles a cell; **X** crosses; **F** plants |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** |

Flowers that break a rule get a red outline. **Show blocked cells** puts a small dot on every empty cell your flowers already rule out, which saves a lot of crossing out. **Hint** takes back a flower that's wrong, uncovers a crossed-out cell that should hold a flower, or plants the next flower in the bed with the fewest open cells.

## Difficulty

- **Easy**: 6×6. The basic steps below are always enough.
- **Medium**: 7×7.
- **Hard**: 8×8, and always needs the advanced steps.

## How to solve

The whole game is about **crossing out** cells where a flower can't go, until each row, column or bed has only one cell left.

### 1. After every flower: cross out its row, column, bed and neighbours

A flower rules out every other cell in its row, its column and its bed, plus the eight cells around it. Cross them out (or turn on **Show blocked cells**) right away.

### 2. Tiny beds first

A bed of one cell is a free flower. A bed of two or three cells is almost as good: look at what all its cells have in common.

```
. . . . . .
. . x x . .
x x B B x x
. . x x . .
```

Here **B B** is a two-cell bed. Whichever of its cells gets the flower, the four cells above and below the pair touch it; and the bed's flower is in this row, so the rest of the row is out too. Every **x** can be crossed out.

### 3. A bed in one row (or column)

If all of a bed's open cells sit in the same row, that bed's flower is in that row, so **nothing else in that row** can have a flower. Cross out the rest of the row. The same goes for columns.

It also works the other way round: if all of a row's open cells are inside one bed, that row's flower is in that bed, so cross out the rest of the bed.

### 4. Look one step ahead (Medium and Hard)

Point at an open cell and ask: *if I planted here, would some row, column or bed be left with nowhere to go?* If yes, cross it out. This catches cells next to a small bed: a cell that touches every remaining cell of a bed can never hold a flower, because it would block that whole bed.

### 5. Groups of beds (Medium and Hard)

The bed-in-one-row idea scales up. If **two beds** together fit inside the same **two rows**, those two rows' flowers belong to those two beds, so every other cell in those two rows can be crossed out. Hard gardens sometimes need three beds in three rows (or columns).

```
Row 3:  A A . B B . .
Row 4:  A . . B . . .
```

Beds **A** and **B** only have cells in rows 3 and 4, so those rows' two flowers are A's and B's. Every other cell in rows 3 and 4 (the dots) can be crossed out.

### Tips

- Start with the smallest beds and the beds hugging an edge; they give the most away.
- Drag to cross out a whole row or column in one go after you plant a flower.
- When stuck, count: if a bed has two open cells left, try each in your head and see which one empties another bed.

## Today's puzzle

The daily Garden Plots is a 7×7 Medium garden, the same for everyone on the same date.
