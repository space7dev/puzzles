# Sliding Picture

A photo is cut into square tiles, one tile is removed, and the rest are shuffled. Slide them back into place to reveal the whole picture.

[All guides](README.md)

## Rules

- The grid has one empty space. Any tile next to it (above, below, left or right) can slide into it.
- Put every tile back in its place. When the picture is whole, the missing piece drops in.
- Every shuffle can be solved. Shuffles are made by sliding tiles away from the finished picture, so the way back always exists.

## Setting up

- **Picture**: choose a sample or upload your own (several at once if you like). **Crop picture** sets which part of the photo is used and how far it's zoomed in. **Remove picture** (tap twice) deletes one of your uploads; the sample pictures always stay.
- **Grid**: 3×3 (8 tiles) up to 6×6 (35 tiles).
- **Difficulty** decides how scrambled the shuffle is: Easy is only a few moves from solved, Hard is thoroughly mixed.
- Press **Shuffle & play** to start.

## Controls

| To... | Do this |
| --- | --- |
| Slide a tile | Click or tap it, or swipe it toward the gap |
| Slide with the keyboard | Arrow keys (only while a puzzle is in play) |
| See the finished picture | **Peek at picture** |
| Show tile numbers | Turn on **Tile numbers** |
| Take back a move | **Undo** (it counts as a move) |
| Start this picture again | **Restart** (a new shuffle) |
| Go fullscreen | Press **F** (Escape to leave) |

## How to solve

Big sliding puzzles look impossible until you learn the one idea that makes them easy: **solve the top row, then the left column, and you are left with a smaller puzzle.** Keep shrinking it until only a 2×2 corner is left.

Turning on **Tile numbers** makes this much easier while you learn. Tile 1 belongs top left, numbers run left to right, row by row.

### 1. The top row, except its last two tiles

Bring tile 1 to its spot, then tile 2, and so on. To move a tile somewhere, first bring the gap next to it on the side you want it to go, then slide it. Move tiles you've already placed as little as possible; if one gets knocked out of place, it's usually only one or two moves to put back.

### 2. The last two tiles of a row

This is the bit that trips everyone up: placing the second-last tile pushes the last one out of reach. The trick is to put them in **together**. For the top row of a 4×4 (tiles 1 2 3 4):

1. With 1 and 2 in place, put **4** where **3** belongs, and **3** directly below it.
2. Bring the gap to the top-right corner without disturbing them.
3. Slide 4 right, then slide 3 up. The row is done.

```
 1  2  4  _        1  2  _  4        1  2  3  4
 .  .  3  .   ->   .  .  3  .   ->   .  .  _  .
```

Do the same for each row until only two rows are left.

### 3. The last two rows, one column at a time

Now work left to right, finishing a column pair at a time, using the same trick turned on its side. For the left column of the last two rows of a 4×4 (tiles 9 and 13):

1. Put **13** where **9** belongs, and **9** just to its right.
2. Bring the gap to the bottom-left corner.
3. Slide 13 down, then slide 9 left.

### 4. The final 2×2

Three tiles and the gap are left. Just cycle them round in a circle until they fall into place; they always will.

### Tips

- **Peek** whenever you're unsure where a piece of the picture goes; it doesn't cost anything.
- On a big grid, solve a 3×3 first. The method is exactly the same at every size.
- Undo is your friend: if a move goes wrong, step back instead of fixing it the long way round.

## Today's puzzle

The daily Sliding Picture is a 4×4 with a medium shuffle, using one of the sample pictures. Everyone gets the same picture and the same shuffle on the same date. Press **Start today's puzzle** when you're ready; the timer starts then.
