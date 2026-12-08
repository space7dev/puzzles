# Nonogram

Number clues around a grid tell you which cells to fill. Fill the right ones and a picture appears.

[All guides](README.md)

## Rules

- Each row and column has a clue, like **3 1 2**. It lists the **runs** of filled cells in that line, in order: here a run of 3, then a run of 1, then a run of 2.
- Runs are separated by **at least one** empty cell. There can be any number of empty cells before, between and after them.
- A clue of **0** means the line is completely empty.
- Fill exactly the right cells to finish. Every puzzle can be solved line by line without guessing; if a picture needs it, a few cells are shown from the start.

## Controls

| To... | Do this |
| --- | --- |
| Fill a cell | Tap it, or drag along a row or column to fill several |
| Mark a cell as empty | **Cross** mode, or right-click / right-drag |
| Clear a cell | Tap a filled cell again in Fill mode (or a crossed one in Cross mode), or Delete |
| Use the keyboard | Arrows move; **F** fills; **X** crosses; Delete clears |
| Take back a move | **Undo** or Ctrl/Cmd+Z (a whole drag is one step) |
| Start over | **Clear** |
| Zoom in on a small screen | The magnifier in the board's top corner (it appears when the squares would be small to tap) |
| Move around while zoomed | Drag the clues, use two fingers, or drag a stroke towards the edge |

A clue turns pale when its line matches. **Hint** first fixes a wrong mark if you have one; otherwise it reveals a cell that line-by-line logic can work out.

## Puzzles

- **Easy** 5×5, **Medium** 10×10, **Hard** 15×15.
- **Random** makes a fresh pattern. **From a picture** turns one of your photos (from Sliding Picture) into a puzzle, keeping its shapes and edges; the photo fades in when you solve it.

## How to solve

Work one line at a time. For each line, ask: *given the clue and the cells I already know, which cells must be filled, and which must be empty, in every possible arrangement?* Mark those, then move to a line that crosses them.

### 1. Lines that fill completely

Add up the clue plus one gap between each pair of runs. If that equals the line's length, there is only one arrangement.

A 10-cell row with clue **3 6**: 3 + 1 + 6 = 10. Fill 3, leave one gap, fill 6. Done.

### 2. Overlap: the most useful technique

Slide a run as far left as it can go, then as far right. Cells covered **both times** must be filled.

A 10-cell row with clue **7**: pushed left it covers cells 1 to 7; pushed right, cells 4 to 10. Cells 4 to 7 are filled either way.

```
Left:  ■ ■ ■ ■ ■ ■ ■ . . .
Right: . . . ■ ■ ■ ■ ■ ■ ■
Sure:  . . . ■ ■ ■ ■ . . .
```

It works with several runs too: do the leftmost and rightmost arrangements of the whole clue, and compare each run with itself. For a 10-cell row with clue **3 4**: leftmost puts 3 at cells 1–3 and 4 at 5–8; rightmost puts 3 at 3–5 and 4 at 7–10. So cell 3 is filled (both 3s cover it), and cells 7 and 8 are filled (both 4s cover them).

### 3. Use the edges

A filled cell near an edge pins the first run. If a line's first run is **3** and cell 2 is filled, that run must cover cell 2, so it ends by cell 4 at the latest: fill cells 2 and 3, and if cell 1 turns out to be empty, the run is cells 2 to 4.

### 4. Cross out what can't be reached

Once a run's possible positions are known, any cell no run can reach is empty. Mark it with a cross. Crosses are as useful as fills: they shorten the line for the next step. When a line's clue is complete, cross out everything else in it.

### 5. Go back and forth

Each new fill or cross in a row changes what's possible in its columns, and the other way round. Keep alternating; that's all line-by-line solving is, and it's enough for every puzzle here.

### Tips

- Start with the biggest clues and the lines with the most filled cells; they give the most away.
- Clues that turn pale are finished: cross out the rest of that line.
- Picture puzzles often have long runs near the edges of shapes; look there first.

## Today's puzzle

The daily Nonogram is a 10×10 random pattern, the same for everyone on the same date.
