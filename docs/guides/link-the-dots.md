# Link the Dots

The board is scattered with pairs of coloured, numbered dots. Join every pair with a line, without crossing any other line, so that the lines fill every square.

[All guides](README.md)

## Rules

- Join each dot to the other dot with the **same colour and number**.
- Lines run **up, down, left and right** through neighbouring squares, never diagonally.
- Lines **can't cross** or share a square, and can't pass through another pair's dot.
- The puzzle is solved when **every pair is linked** and **every square is filled**. Linking every pair with squares still empty isn't enough; the game tells you how many are left.
- Every board has exactly one answer: the generator checks every way of filling it before you see it.

## Controls

| To... | Do this |
| --- | --- |
| Draw a line | Drag from a dot towards its partner |
| Carry on a line | Drag from the end (or any square) of the line |
| Rub part of a line out | Drag back along it |
| Clear a whole line | Tap either of its dots, or Delete |
| Use the keyboard | Arrows move; Enter or Space picks up a dot or line, arrows draw, Enter puts it down |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** |

Drawing over another pair's line **cuts it** back to where you crossed it. Change your mind before you let go and the cut line comes back. A finished line tints the squares it fills, so you can see at a glance what's done. **Hint** draws one line of the answer, finishing a line you've started on the right track first and cutting any line in its way.

## Difficulty

- **Easy**: 5×5 with 4 or 5 pairs.
- **Medium**: 7×7 with 6 to 8 pairs.
- **Hard**: 9×9 with 9 to 11 pairs. Longer lines, more winding.

## How to solve

The secret is the last rule: **every square must be filled**. Most moves come from asking "what line could possibly fill this square?" rather than "how do I get from this dot to that one?"

### 1. Corners and squeezed squares

An empty corner square has only two neighbours. Whatever line fills it must come in through one and leave through the other.

```
A B . .
C . . .
. . . .
```

If corner **A** is empty, then B, A and C are all on the same line, turning the corner. The same goes for any empty square with only two open neighbours left, such as a square squeezed between a wall and a finished line.

### 2. Hug the edges

Lines near the edge usually run along it. A dot on the edge with its partner further along the same edge, and nothing between them, is very often joined straight along the edge: any other route would leave the edge squares with no line able to reach them.

### 3. Never wall off a pocket

Whenever you draw, look at the empty squares you leave behind. A pocket of empty squares that **no pair can reach** can never be filled, so the line you just drew is wrong. Likewise, never cut a pair off from its partner.

### 4. Lines never brush against themselves

In every board here, no line ever runs right alongside another part of the same line. A tight hairpin, where a line doubles back to sit next to itself, is never part of the answer.

```
1 1 1 1
1 1 1 1
```

Here line 1 runs along the top row and comes straight back along the row below it, so the two halves touch. If your line does this, think again: in the answer, the space between the two halves is always filled by another line.

### 5. Start with the obvious pairs

Two dots close together with only one sensible route are a good start. So are dots in the corners, whose lines have only two ways to leave. Every finished line makes its neighbours' choices smaller.

### Tips

- Draw what you're sure of first, then fill around it.
- If every pair is linked but squares are still empty, find a line that could bend to cover them without leaving anything else empty.
- On Hard boards, work from the edges inwards: the centre is decided last.

## Today's puzzle

The daily Link the Dots is a 7×7 Medium board, the same for everyone on the same date.
