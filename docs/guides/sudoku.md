# Sudoku

Nine rows, nine columns, nine 3×3 boxes. Fill the grid so each one holds the digits 1 to 9 exactly once.

[All guides](README.md)

## Rules

- Each **row**, **column** and **3×3 box** contains every digit from 1 to 9, once.
- Some digits are given at the start (shown in bold). You can't change them.
- Every puzzle has exactly one solution, and you can always reach it by logic alone.

## Controls

| To... | Do this |
| --- | --- |
| Pick a cell | Click or tap it; arrow keys move |
| Enter a digit | Tap it on the number pad, or type 1 to 9 |
| Clear a cell | **Erase**, Delete or Backspace (typing the same digit again also clears it) |
| Pencil in possibilities | **Notes** (or **N**), then tap digits |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** (undoable) |

The number pad shows how many of each digit are still to place. **Show conflicts** highlights a digit repeated in a row, column or box. When you place a digit, it's removed from the notes in the same row, column and box automatically.

**Hint** fills the selected cell if it's empty or wrong; otherwise it fixes a wrong entry; otherwise it fills the cell with the fewest possibilities, the one you'd most likely find next.

## Difficulty

- **Easy**: plenty of clues; only the two "single" techniques below are ever needed.
- **Medium**: as few clues as possible while still needing only singles.
- **Hard**: also needs pointing, claiming and naked pairs.

## How to solve

### Hidden singles: scanning

Pick a digit, say 5, and a box that doesn't have one yet. Look along the rows and columns that pass through the box: every 5 already in those lines rules out a whole line of cells in the box. If only **one** cell in the box is left for the 5, that's where it goes.

```
 5 . . | . . . | . . .      Rows 1 and 3 already have a 5, and
 . . . | . . . | . X .      columns 7 and 9 have one lower down
 . . . | . 5 . | . . .      (not shown). In the top-right box,
                            the 5 can only go at X.
```

Sweep through 1 to 9 like this, box by box. It's the fastest way to make progress, and on Easy it solves the whole puzzle. The same works for rows and columns: if a digit has only one possible cell in a row, it goes there.

### Naked singles: one cell, one option

Look at one empty cell and count which digits are already in its row, column and box. If eight different digits are there, the ninth is the answer.

### Using notes

When scanning stops giving answers, start writing notes: the digits each empty cell could still be. Notes make the next techniques visible. Fill them in for a box or a row at a time rather than the whole grid at once.

### Pointing (Hard)

If, within one box, a digit can only go in cells that are all in the same row, then that digit must be in that row **inside that box**, so you can remove it from the rest of that row outside the box. The same works for columns.

```
 . . . | . . . | . . .      7 marks where a 7 could still go.
 7 7 . | . 7 . | 7 . .      In the left box, it can only go in
 . . . | . . . | . . .      row 2. So the 7s outside that box
                            in row 2 can be removed.
```

### Claiming (Hard)

The reverse: if in one row a digit can only go in cells that are all in the same box, remove that digit from the other cells of that box.

### Naked pairs (Hard)

If two cells in the same row (or column, or box) have exactly the same two possibilities, say {3, 8}, then those two digits belong in those two cells, one each. Remove 3 and 8 from every other cell in that row.

### Tips

- When you place a digit, immediately check its row, column and box for a new single; one answer often unlocks the next.
- Digits that already appear seven or eight times (see the number pad counts) are the quickest to finish.
- If you make a mistake, **Show conflicts** catches repeats, and Undo steps back.

## Today's puzzle

The daily Sudoku is a Medium puzzle, the same for everyone on the same date.
