# Pipe Connect

A spring in the middle of the board, and a network of pipe tiles all turned the wrong way. Turn them until water flows to every pipe.

[All guides](README.md)

## Rules

- Tap a tile to turn it a quarter turn clockwise.
- Water flows from the spring through every pipe whose openings line up with a neighbour's.
- You've finished when **every** tile has water and **no pipe has an open end** (an opening that points at the edge of the board or at a tile that doesn't connect back).
- Any arrangement that does this counts, not only the one the puzzle was made from.

## The tiles

| Tile | Openings | Turns that look different |
| --- | --- | --- |
| End | 1 | 4 |
| Straight | 2, opposite | 2 (across or down) |
| Bend | 2, next to each other | 4 |
| Tee | 3 | 4 |
| Cross | 4 | 1 (it never needs turning) |

## Controls

| To... | Do this |
| --- | --- |
| Turn a tile clockwise | Tap or click it (Enter or **R** with the keyboard) |
| Turn a tile back | Shift+R |
| Lock a tile you're sure of | Right-click, long press, or **L** (a locked tile ignores taps) |
| Move with the keyboard | Arrow keys |
| Take back a turn | **Undo** or Ctrl/Cmd+Z |

**Flowing** shows how much of the network has water. **Hint** turns one tile to its solution position, preferring tiles next to the water, and locks it.

## Difficulty

**Easy** 5×5, **Medium** 7×7, **Hard** 9×9.

## How to solve

### 1. The edges and corners decide themselves

A pipe can never point off the board. So:

- A **straight** on an edge must run **along** the edge.
- A **bend** in a corner has only one possible turn: pointing into the board on both sides.
- A **tee** on an edge must have its flat side against the edge.

Turn these first and **lock** them. Locked tiles are fixed points you can build from.

### 2. Two ends never face each other

If two end tiles pointed at each other, they'd form a little pair cut off from the rest of the network. So an end tile next to another end tile must point somewhere else.

### 3. No loops

The pieces add up to exactly enough connections to join every tile together once. If you close a loop, some other part of the board must end up cut off. So if turning a tile would close a circle of pipes, that turn is wrong.

### 4. Work inward from the fixed tiles

Every tile you lock tells its neighbours something: if a locked tile has an opening facing a neighbour, that neighbour must have an opening facing back (and if it doesn't, the neighbour must not). Follow those clues tile by tile, locking as you go. The water spreading from the spring shows you which part is already connected.

### Tips

- Lock generously. It stops stray taps from undoing your work and makes the board easier to read.
- Look for tiles with only one sensible turn, like a bend squeezed between a locked straight and the edge.
- On Hard, finish the outer ring first; the middle then has far fewer options.

## Today's puzzle

The daily Pipe Connect is a 7×7 Medium network, the same for everyone on the same date.
