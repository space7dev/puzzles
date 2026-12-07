# Turning Piece by Piece into a puzzle collection

Suggestions for growing the sliding picture puzzle into a collection of different puzzle games: logic, number, word and spatial puzzles, with picture puzzles as one category among them.

## What makes a game a good fit

The app runs entirely in the browser, saves locally, has a calm tone, and works with touch and keyboard. Prefer games that:

1. **Generate puzzles with code**, not hand-made levels. That gives endless puzzles, no level files to maintain, and no server.
2. **Are guaranteed solvable**, ideally with exactly one solution. The sliding puzzle already does this (it shuffles only with legal moves); every new game needs its own equivalent.
3. **Work on a phone and with a keyboard.**
4. **Are genres, not copies of one particular game.** Sudoku, nonograms and mine-finding are generic genres anyone can build. Copying a specific branded game (its name, look, or exact rules) is not a good idea; any game we add gets its own design.

## Suggested games

Effort: **S** = small, **M** = medium, **L** = large. Most of the effort is usually in *generating good puzzles*, not in drawing the board.

### Logic

| Game | How it plays | Effort | Notes |
| --- | --- | --- | --- |
| **Sudoku** | Fill a 9×9 grid so each row, column and 3×3 box has 1–9. | M | The best-known logic puzzle; a must for a collection. |
| **Nonogram** | Fill grid cells to match number clues for each row and column; the result is a picture. | M–L | Links naturally to the picture games: a nonogram can be made from the user's own photo. |
| **Mine-finding** | Uncover cells; numbers show how many hidden mines touch each cell. Flag the mines. | M | Making puzzles that never force a guess suits the calm tone and sets ours apart. |
| **Toggle Lights** | Tapping a cell flips it and its neighbours. Turn every light off. | S | Very small to build; a good first game for proving the new structure. |
| **Math Cages** | Fill a Latin square (each row/column has each number once) where outlined groups must add/multiply to a target. | M–L | For players who like numbers; reuses most of the Sudoku code. |

### Spatial / paths

| Game | How it plays | Effort | Notes |
| --- | --- | --- | --- |
| **Pipe Connect** | Rotate pipe pieces until water flows from the source to every pipe with no open ends. | M | Easy to generate, satisfying on touch. Reuses the "tap to rotate" idea. |
| **Link the Dots** | Draw paths joining same-coloured dot pairs so paths fill the board without crossing. | L | Popular genre, but generating good, full-board puzzles is hard. Later. |

### Words

| Game | How it plays | Effort | Notes |
| --- | --- | --- | --- |
| **Word Search** | Find hidden words in a letter grid by dragging across them. | S–M | Themed word lists can be small and hand-written, so no dictionary is needed. |
| **Letter Wheel** | Make as many words as possible from a set of 6–7 letters. | M | Needs a dictionary file (see "Word games need a word list" below). |

### Pictures (what already exists, plus easy extensions)

| Game | Effort | Notes |
| --- | --- | --- |
| **Sliding puzzle** (exists) | — | Becomes the first game in the collection. |
| **Picture Swap** (tap two pieces to swap) | S | Reuses the board almost entirely. |
| **Jigsaw** (interlocking drag-and-snap pieces) | L | Most familiar picture puzzle; worth doing later. |

### Lower priority
- **Box-pushing puzzles.** Good puzzles in this genre are usually designed by hand, and generators produce dull levels.
- **Number-merge and daily word-guessing games.** Both are very closely tied to one specific famous game. Only worth doing with a clearly original twist.
- **Memory match / sequence recall.** Easy, but light on depth. A good kids' option.

## How each top pick guarantees a fair puzzle

**Sudoku**
- Make a full valid grid by backtracking with a random number order. Then remove numbers one at a time, putting each back if the puzzle stops having exactly one solution. The solver only needs to count up to 2 solutions.
- Rate difficulty by **which solving techniques are needed**, not by how many numbers are given: singles only = easy; pairs/pointing = medium; anything harder = hard. Clue count is a poor measure.
- Needed features: pencil marks, highlighting conflicts (optional), number entry from the keyboard, an on-screen number pad on phones.

**Nonogram**
- Random grids at about 55% filled; keep only those that a line-by-line solver can finish without guessing. That guarantees exactly one solution and no guessing.
- **From a photo:** shrink the user's picture to 10×10 / 15×15, threshold it to black and white, then run the same check. Adjust the threshold or reveal a few cells as hints until it passes. Finish by fading the colour photo in over the solved grid.

**Mine-finding**
- First tap is always safe (place the mines after it).
- **No-guess mode:** after generating, run a simple deduction solver from the first tap. If it gets stuck, move a mine and try again. Fallback after N tries: reveal one safe cell.
- Touch: switch between dig and flag modes, plus long-press to flag.

**Toggle Lights**
- Start from all-off and apply random taps. That guarantees a solution.
- The shortest solution can be calculated exactly (a small system of on/off equations, solved by Gaussian elimination). Use it to show a target ("par") score and to offer hints.

**Pipe Connect**
- Make a random tree covering every cell (randomised depth-first search), turn its connections into pipe pieces, then rotate each piece randomly.
- Check for "solved" by **connectivity** (everything reached from the source, no open ends), not by comparing rotations. Some boards have more than one correct answer.

**Word Search**
- Place words from a themed list in 8 directions, letting words share letters; fill the rest with random letters.
- Avoid accidentally spelling rude words in the filler; a small blocklist check is enough.

## Changes to the code

The app is currently **one game**: `App.tsx` calls `usePuzzle` directly, the control panel always shows the picture library, and the save format only knows sliding-puzzle state. Turning it into a collection needs a refactor first, **with the sliding puzzle working exactly as before**.

### 1. App shell and a home screen
- A **home screen** with a card for each game, grouped by category (Logic, Spatial, Words, Pictures), plus "continue where you left off".
- The URL hash picks the game: `#/sudoku`, `#/slide`. No router dependency needed, and games are linkable.
- Keep the shared header, theme toggle and footer. The **How to play** content comes from each game.
- **Load each game only when opened** (`React.lazy` + dynamic `import()`), so adding games doesn't slow down the first load.

### 2. A game registry
Each game lives in `src/games/<id>/` and exports one definition:

```ts
// src/types/game.ts
export type GameDefinition<State, Settings> = {
  id: GameId;                          // "slide" | "sudoku" | "mines" | ...
  name: string;
  category: "logic" | "spatial" | "words" | "pictures";
  defaultSettings: Settings;           // size, difficulty, picture, ...
  create(settings: Settings, rng: Rng): State;
  isSolved(state: State): boolean;
  validate(saved: unknown): saved is State;   // used when loading a save
  load(): Promise<{ Board: ComponentType<BoardProps<State>>;
                    SettingsPanel: ComponentType<SettingsProps<Settings>>;
                    Help: ComponentType }>;
};
```

- Keep game logic in `logic.ts` / `generate.ts` with no React code, so it can be unit-tested the way `lib/puzzle.ts` is today.
- The picture library and cropper become the **settings panel for picture games** only.

### 3. Shared building blocks
| Building block | Comes from | Used by |
| --- | --- | --- |
| `useGameSession`: timer, status, undo/redo, moves | Split out of `usePuzzle` | All |
| `CellGrid`: accessible grid with arrow-key focus movement (only one cell in the tab order) and pointer/drag input | New (also fixes the "every tile is a tab stop" issue from the review) | Sudoku, Nonogram, Mines, Lights, Pipes, Word Search, Math Cages |
| **Seeded random numbers** (e.g. mulberry32) | New; replaces `Math.random()` in shuffles | All; makes tests repeatable and allows a daily puzzle |
| Celebration, sound, difficulty dropdown | Existing components, made generic | All |
| Generating in a **Web Worker** | New | Sudoku / Nonogram / Mines at large sizes, so the screen doesn't freeze while generating |

### 4. Saving
- Store each game's save under its own key (`game:sudoku`, `game:slide`, ...) with a version number. Switching games never loses progress.
- Treat the current save format (no version) as `game:slide`, so existing players keep their puzzle.
- Add a `stats` store: best time, games won, current streak, per game and difficulty.
- **Fix the two-tab overwrite from the review first.** More saved state means more ways to lose data.

### 5. Word games need a word list
- Word Search can use small hand-written theme lists.
- Letter Wheel needs a full dictionary. Use a freely licensed list (check the licence); expect several hundred KB compressed, so load it only when a word game opens.
- Decide early whether word games are English-only.

### 6. Tests
- `npm test` should run every test file: `tsx --test "src/**/*.test.ts"`.
- Every generator gets property tests over many seeds: puzzles are valid, have exactly one solution where promised, and difficulty ratings stay in range.

## Suggested order

| Phase | Work | Why |
| --- | --- | --- |
| 0 | Storage fixes, app shell, home screen, registry, seeded random numbers; sliding puzzle moved in unchanged | Everything else depends on it |
| 1 | **Toggle Lights** | Small; proves the registry, `CellGrid` and saving with a game very different from the slider |
| 2 | **Sudoku** | Most-wanted logic game; builds the solver, Web Worker and difficulty-rating parts |
| 3 | **Mine-finding** (no-guess) and **Nonogram** (including from your photos) | Reuse the solver and grid code; Nonogram links back to the picture games |
| 4 | **Pipe Connect**, **Word Search** | Add the spatial and word categories |
| 5 | Stats, streaks, a **daily puzzle** for each game (same seed for everyone on a date, works offline) **(done)** | Gives players a reason to come back |
| 6 | Bigger games: **Jigsaw** **(done)**, **Math Cages** **(done)**, **Letter Wheel**, **Link the Dots** **(done)** |
| 6b | **Garden Plots** (one flower per row, column and bed; none touching) **(done)** | Added on request; a daily-friendly logic puzzle | Larger projects on a stable base |
| 7 | **Number Bridges**, **Lamplight**, **Cross Sums** (original takes on bridge-building, lighting and number-crossword puzzles) **(done)** | Requested together; each board has one answer found without guessing |

**If you want only three new games:** Sudoku, Mine-finding and Nonogram. Together with the sliding puzzle they cover the biggest audiences, share most of their code (grid, solver, generation off the main thread), and Nonogram keeps the "your own pictures" idea alive.
