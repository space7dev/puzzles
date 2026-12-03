# Mine Finder

Mines are hidden in a field of covered cells. Uncover every safe cell, using the numbers as clues, without opening a mine.

[All guides](README.md)

## Rules

- Each opened cell shows how many of its **eight neighbours** (including diagonals) are mines. A blank cell has no mine around it, and its neighbours open automatically.
- Open every safe cell to clear the field. You don't have to flag the mines, but flags help you keep track.
- **The first tap is always safe** and opens an area: the mines are only placed after it.
- **No guessing, ever**: every field can be cleared by logic alone. A loss is always a slip, never bad luck.

## Controls

| To... | Do this |
| --- | --- |
| Open a cell | Tap or click it (Enter or Space with the keyboard) |
| Flag a mine | Right-click, long press, **Flag** mode, or **F** |
| Open around a finished number | Tap a number whose mines are all flagged: its other neighbours open |
| Move with the keyboard | Arrow keys |

The **Mines** counter shows how many mines are left to flag. If you do open a mine, **Undo mistake** takes it back and you carry on; the number of undone mistakes is shown, and a mistake keeps that solve off your best times.

## Difficulty

- **Easy**: 9×9 with 10 mines.
- **Medium**: 12×12 with 24 mines.
- **Hard**: 14×14 with 38 mines.

## How to solve

### 1. The two basic rules

Look at one number and its covered neighbours:

- **All mines:** if a number equals how many covered cells touch it, every one of those cells is a mine. Flag them.
- **All safe:** if a number already has that many flags around it, every other covered neighbour is safe. Open them (tap the number to open them all at once).

Most of every game is just these two rules, applied over and over.

### 2. Comparing two numbers (the subset rule)

When two numbers share some of their covered neighbours, compare them. If one number's covered cells are all among the other's, the **difference** has to be in the extra cells.

```
 |  1  1  .     Two opened 1s, the left one against the edge of the
 |  A  B  C     board; A, B and C are covered. The left 1 touches A
                and B; the right 1 touches A, B and C. The left 1's
                mine is in A or B, and that already satisfies the
                right 1, so C is safe.
```

### 3. Patterns worth knowing

Where a row of numbers runs along a straight line of covered cells, with nothing else covered around them:

- **1-2-1**: the mines are under the two 1s; the cell under the 2 is safe.
- **1-2-2-1**: the mines are under the two 2s; the cells under the 1s are safe.

Both come straight from the subset rule; once you recognise them, they're instant.

### 4. The mine count

Near the end, the counter helps. If 2 mines are left and a group of cells can only hold 2 between them, every other covered cell on the board is safe.

### Tips

- Work from the edges of open areas inward; that's where the clues are.
- Flag mines as soon as you're sure of them: it makes the "all safe" rule (and tapping numbers) much quicker.
- Never guess. If you can't see a move, compare neighbouring numbers in pairs; the answer is always there.

## Today's puzzle

The daily Mine Finder is a Medium field (12×12, 24 mines). To make sure everyone gets the same mines, it starts with the middle opened for you.
