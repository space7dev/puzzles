# Math Cages

Fill a square grid with numbers, Sudoku-style, while every outlined cage makes its target with its operation.

[All guides](README.md)

## Rules

- On an n×n grid, use the numbers 1 to n. A 4×4 grid uses 1 to 4; a 6×6 grid uses 1 to 6.
- Each number appears **once in every row and every column**.
- Thick lines outline the **cages**. The label in a cage's corner is its target and operation:

| Label | Means |
| --- | --- |
| **7+** | the cage's numbers add up to 7 |
| **12×** | they multiply to 12 |
| **2−** | the two numbers differ by 2 (either can be bigger) |
| **3÷** | one number is three times the other |
| **4** (no sign) | a one-cell cage: the number is 4, already filled in for you |

- Subtraction and division cages always have exactly two cells.
- A number **can** repeat inside a cage, as long as the repeats aren't in the same row or column. For example, an L-shaped cage can hold two 2s on its diagonal.
- Every puzzle has exactly one solution, reachable by logic alone.

## Controls

| To... | Do this |
| --- | --- |
| Pick a cell | Click or tap it; arrow keys move |
| Enter a number | Number pad, or type it |
| Clear a cell | **Erase**, Delete or Backspace |
| Pencil in possibilities | **Notes** (or **N**) |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** (keeps the given numbers) |

**Show conflicts** marks repeated numbers, and turns a cage's label red when the cage is full but misses its target. **Hint** fills the selected cell if it's empty or wrong; otherwise it fixes a wrong number; otherwise it helps finish the cage that's closest to done.

## Difficulty

- **Easy**: 4×4, with +, − and ×. Only the basic steps are needed.
- **Medium**: 5×5, with all four operations.
- **Hard**: 6×6 with bigger cages; always needs the advanced steps below.

## How to solve

### 1. Start with the cages that have few options

Some cages almost solve themselves. Learn to spot them:

| Cage | Possible numbers |
| --- | --- |
| **3+** in two cells | 1 and 2 |
| **12×** in two cells (on 4×4) | 3 and 4 |
| **3−** in two cells (on 4×4) | 1 and 4 |
| **4÷** in two cells | 1 and 4 |
| **2÷** in two cells (on 4×4) | 1 and 2, or 2 and 4 |
| Two cells adding to the **biggest** possible total (e.g. **11+** on 6×6) | 5 and 6 |

Write the options as notes. Two cells that must be {1, 2} in the same row tell you that no other cell in that row is a 1 or a 2.

### 2. Think in sets, then in order

First work out *which* numbers a cage holds, then *where* they go. A two-cell **5+** on 4×4 is {1, 4} or {2, 3}; if the row already has a 4, it must be {2, 3}. Once you know a cage's set, the row and column rules usually decide the order.

### 3. Multiplication clues: think about factors

Products are full of information. On 6×6, a **60×** cage must contain a 5 (in three cells it's 3 × 4 × 5 or 2 × 5 × 6), because 5 is the only number up to 6 that 5 divides. On 5×5 and 6×6, any product divisible by 5 needs the 5. A **2×** in two cells can only be 1 and 2, since its two cells share a row or column and can't repeat.

### 4. Singles, just like Sudoku

Each row and column needs every number once. If a number has only one possible cell left in a row, it goes there. If a cell has only one possible number left, write it in.

### 5. Row totals (a handy shortcut)

Every row and column adds up to the same total: 10 on 4×4, 15 on 5×5, 21 on 6×6. If a row is covered by cages you've worked out, plus one unknown cell, subtract to find it.

### 6. The cage-line rule (Medium and Hard)

If **every** possible filling of a cage puts a certain number in the same row (or column), then no other cell in that row can hold that number.

```
 Row 2:  [ 3− ][ 3− ]  .   .   .     A 3− cage lying in row 2 on a 5×5
                                      grid is {1,4} or {2,5}. That
                                      alone decides nothing, but if a 2 is
                                      already in row 2, the cage must be
                                      {1,4}: no other cell in row 2 can
                                      be a 1 or a 4.
```

### 7. Pairs (Medium and Hard)

If two cells in a row both have exactly the same two possibilities, say {2, 5}, those two numbers are used up by those two cells. Remove 2 and 5 from the rest of the row.

### Tips

- Fill in notes for the small cages first; they spread information fastest.
- After every number you place, check its row and column for a new single.
- If a cage keeps you stuck, list every filling it could have on scrap paper; often all but one break a row or column.

## Today's puzzle

The daily Math Cages is a 5×5 Medium puzzle, the same for everyone on the same date.
