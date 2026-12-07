# Lamplight

A grid of white squares and dark walls. Place lamps so that every white square is lit, without any lamp shining on another.

[All guides](README.md)

## Rules

- A lamp goes on a white square. It lights **its own square** and every square in a straight line from it (up, down, left and right) **until a wall** or the edge.
- **Every white square** must be lit.
- **No lamp may shine on another lamp**: two lamps can't share a row or column unless a wall stands between them.
- A wall with a **number** has exactly that many lamps on the squares **right beside it** (up, down, left and right, not diagonally). Walls without a number can have any number of lamps beside them.
- Every board has exactly one answer, and you can find it without guessing: a solver checks this before you see the board.

## Controls

| To... | Do this |
| --- | --- |
| Place a lamp | Tap or click a white square |
| Mark a square "no lamp here" | Tap it again for a dot, or right-click it |
| Clear a square | Tap it a third time |
| Use the keyboard | Arrows move (skipping walls); L places a lamp, X a dot, Delete clears, Enter cycles |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** |

Lit squares glow yellow. A lamp turns **red** when it shines on another lamp. A number **fades** when it has exactly its lamps beside it and turns **red** when it has too many. Dots are just notes for yourself: they don't light anything, and you don't need them to finish. **Hint** fixes one square: a wrong lamp first, then a dot where a lamp belongs, then a missing lamp.

## Difficulty

- **Easy**: 7×7 with plenty of numbers. Every square can be worked out with the basic moves below.
- **Medium**: 10×10 with fewer numbers. Now and then you'll need to think one step ahead.
- **Hard**: 13×13 with fewer numbers still.

## How to solve

### 1. The sure numbers

Some numbers settle themselves:

- A **0** has no lamps beside it: put a dot on each side.
- A **4** has lamps on all four sides.
- A number equal to its **open sides** (a 3 against the edge, a 2 in a corner, a 1 with only one white square beside it) fills them all with lamps.

### 2. A lamp darkens its lines

As soon as you place a lamp, nothing else in its row or column (up to the walls) can have a lamp. Dot those squares if it helps you see it.

### 3. Squares with only one way to be lit

Look for a white square that isn't lit yet. Which squares could still light it? Itself, plus the squares it can see that aren't ruled out. If there's only **one** such square left, a lamp goes there.

```
#  #  #
#  ?  •
#  #  #
```

Here `#` is a wall and `•` a dot at the edge of the board. The `?` has walls on three sides and a dotted square on the fourth, so only a lamp on `?` itself can light it.

### 4. Numbers that are nearly done

A **2** with one lamp beside it already, and two open sides, needs one more lamp on one of those two sides. A square that's **already lit** can never hold a lamp, because the lamp lighting it would shine on it. So if one of the two sides is lit, the lamp goes on the other.

When a number has **all its lamps**, dot its remaining sides.

### 5. Think one step ahead (Medium and Hard)

When the simple moves run out, pick a square and ask: **what if a lamp went here?** Follow what that forces. If it leads to a lamp shining on another, a number with too many lamps, or a square nothing can light, the lamp can't go there, so put a dot. This is still reasoning, not guessing: you're ruling something out.

### Tips

- Start with 0s and 4s, then the numbers by the edges.
- Long open rows and columns are lit by few lamps; small pockets between walls usually need their own.
- If everything is lit but the puzzle isn't finished, a numbered wall has the wrong number of lamps beside it.

## Today's puzzle

The daily Lamplight is a 10×10 Medium board, the same for everyone on the same date.
