# Cross Sums

A crossword made of numbers. Fill the white squares with digits so that every run adds up to its clue.

[All guides](README.md)

## Rules

- Put a digit from **1 to 9** in every white square.
- A **run** is an unbroken line of white squares across or down. Its **clue** sits in the dark square just before it: the number in the **top right** of that square is the across run's total, and the number in the **bottom left** is the down run's.
- The digits in a run **add up to its clue**.
- **No digit appears twice** in the same run. (It can appear again in a different run.)
- Every puzzle has exactly one answer, and you can find it without guessing: a solver checks this before you see the board.

## Controls

| To... | Do this |
| --- | --- |
| Pick a square | Tap or click it, or use the arrow keys (they skip dark squares) |
| Enter a digit | Tap a number below the board, or type 1 to 9 |
| Clear a square | **Erase**, Delete, Backspace or 0 |
| Pencil in possibilities | Turn **Notes** on (or press N), then tap numbers |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** |

Entering a digit removes it from the notes along both of that square's runs. Squares that repeat a digit in a run turn red. A clue **fades** once its run is full and right, and turns **red** if its run can't add up any more (too much already, or full and wrong). **Show combinations** (on by default) lists the digit sets that could still make the selected square's runs, leaving out any that don't fit the digits you've placed. **Hint** fills one square: a wrong digit first, then a square in the run that's closest to finished.

## Difficulty

- **Easy**: 5×5 playing squares, runs of 2 to 4.
- **Medium**: 7×7, runs up to 5.
- **Hard**: 8×8, with more runs crossing each other.

## How to solve

Everything comes from the **combinations**: the sets of different digits that make a given total in a given number of squares.

### 1. The one-way sums

Some totals can only be made one way. Learn these and you'll always have a place to start:

| Squares | Total | Digits |
| --- | --- | --- |
| 2 | 3 | 1 2 |
| 2 | 4 | 1 3 |
| 2 | 16 | 7 9 |
| 2 | 17 | 8 9 |
| 3 | 6 | 1 2 3 |
| 3 | 7 | 1 2 4 |
| 3 | 23 | 6 8 9 |
| 3 | 24 | 7 8 9 |
| 4 | 10 | 1 2 3 4 |
| 4 | 11 | 1 2 3 5 |
| 4 | 29 | 5 7 8 9 |
| 4 | 30 | 6 7 8 9 |

### 2. Where two runs cross

A square belongs to one across run and one down run, so its digit must fit **both**. If the across run is 16 in two (7 or 9) and the down run is 4 in two (1 or 3), the runs can't share a square at all. If the down run is 23 in three (6, 8 or 9), the square must be **9**, the only digit in both sets.

### 3. Finishing a run

Once all but one square of a run is filled, the last digit is the clue minus the rest. A run of 3 with total 12 that already holds 3 and 4 needs a **5**.

### 4. Ruling digits out

A large total in a short run needs big digits: 15 in two can't use anything below 6 (because 9 is the biggest partner). A small total needs small digits: 5 in two can only use 1 to 4. Pencil these limits in as notes, then let the crossing runs narrow them.

### Tips

- Start with the one-way sums, then their crossings.
- Notes are worth it on Medium and Hard: write the possible digits, and cross them off as runs fill.
- A red clue means a run already has too much, or a wrong total; fix it before you go on.

## Today's puzzle

The daily Cross Sums is a 7×7 Medium puzzle, the same for everyone on the same date.
