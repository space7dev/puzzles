# Number Bridges

The board is a stretch of water dotted with islands, each showing a number. Join the islands with bridges so that every island has exactly its number of bridges and all of them are joined into one network.

[All guides](README.md)

## Rules

- Each island needs **exactly its number** of bridges.
- Bridges run in **straight lines** along a row or column, from one island to the next one it can see. They can't bend or pass over an island.
- Two islands can share **one or two** bridges, never more.
- Bridges **can't cross** each other.
- When you're done, **every island is connected** to every other one, through bridges and other islands.
- Every board has exactly one answer, and you can find it without guessing: a solver checks this before you see the board.

## Controls

| To... | Do this |
| --- | --- |
| Build a bridge | Drag from an island towards the one you want to join |
| Make it a double | Drag the same way again (a third time takes it away) |
| Change a bridge | Tap it: one becomes two, two become none |
| Use the keyboard | Arrows move between islands; Shift+arrow builds a bridge that way |
| Clear an island's bridges | Select it and press Delete |
| Take back a move | **Undo** or Ctrl/Cmd+Z |
| Start over | **Clear** |

While you drag, a dashed line shows where the bridge will go. It turns red if a bridge already crosses that way, and nothing is built. An island **turns green** when it has exactly its number, and gets a **red ring** if it has too many. **Hint** fixes one bridge: a wrong one first, then a missing one.

## Difficulty

- **Easy**: 7×7 with 8 to 12 islands.
- **Medium**: 9×9 with 14 to 20 islands.
- **Hard**: 12×12 with 24 to 34 islands.

## How to solve

Most moves come from comparing an island's number with **how many neighbours it has**. Each neighbour can take at most two bridges.

### 1. Full islands

An island with as many bridges as it could possibly hold needs a double to every neighbour.

```
    .
. . 4 . . 2
    .
    3
```

The 4 above has only two neighbours (the 2 to its right and the 3 below), and two neighbours can hold at most four bridges. So it gets a double bridge to each. In the same way, an 8 always has doubles in all four directions, a 6 with three neighbours has three doubles, and a 4 in a corner has two.

### 2. Nearly full islands

If an island's number is **one less** than the most it could hold, every neighbour gets **at least one** bridge. A 3 with two neighbours, a 5 with three, and a 7 with four all work this way: build one bridge each way, then look again.

### 3. Islands with one way out

An island with a single neighbour must send all its bridges that way. A 2 with one neighbour has a double; a 1 has a single.

### 4. Don't cut anyone off

Every island must end up connected to all the others, so a small group can't be **closed off**:

- Two 1s that see each other can't be joined to each other. Each would be used up, and the pair would be cut off from everything else.
- Two 2s can't share a double bridge, for the same reason.
- More generally, before you finish a group of islands, check that something in it can still reach the rest of the board.

### 5. Bridges block each other

A bridge across the water rules out every bridge that would cross it. When a neighbour is blocked this way, the island has one fewer neighbour, and rules 1 to 3 often apply again.

### Tips

- Start with 8s, 6s with three neighbours, 4s with two, and any island with only one neighbour.
- Count what's left: an island that needs 3 more, with two neighbours that can each take at most one more, can't be right. Something nearby is wrong.
- If every island is green but the puzzle isn't finished, the islands have split into separate groups. Look for a group that should connect to another.

## Today's puzzle

The daily Number Bridges is a 9×9 Medium board, the same for everyone on the same date.
