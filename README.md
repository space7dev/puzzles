# Piece by Piece

A small collection of calm puzzle games built with React and TypeScript. Everything runs in the browser and saves locally; nothing is uploaded.

## Games

- **Sliding Picture**: slide tiles back into place to reveal a picture (your own photos or the samples).
- **Jigsaw**: drag interlocking pieces into place to rebuild a picture (16, 36 or 64 pieces, from the same picture library).
- **Sudoku**: easy, medium and hard puzzles, generated in the browser.
- **Math Cages**: fill a 4×4 to 6×6 grid so every row and column holds each number once and every outlined cage makes its target (add, subtract, multiply or divide).
- **Cross Sums**: fill the runs of a number crossword with digits that add up to their clues, no digit twice in a run.
- **Garden Plots**: plant one flower in every row, column and garden bed, with no two flowers touching.
- **Lamplight**: place lamps until every white square is lit, with no lamp shining on another and every numbered wall's count met.
- **Mine Finder**: find the hidden mines from the number clues; every field can be cleared without guessing.
- **Nonogram**: fill cells to match row and column clues and uncover a picture, either a random pattern or one made from your own photos.
- **Pipe Connect**: turn tiles until water flows from the spring to every pipe.
- **Link the Dots**: join every pair of matching dots with lines that don't cross and together fill the whole board.
- **Number Bridges**: join numbered islands with bridges until each has its number and they all form one network.
- **Word Search**: find themed words hidden in a letter grid.

**New to a puzzle?** The [player guides](docs/guides/README.md) explain the rules, the controls and how to solve each one, from first moves to the clever ones. In the app, open them with **Guide** at the top of any puzzle (or **Read the full guide** in How to play). The app renders these same files, so editing a guide here updates it in the app too.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Every page fits the window with no scrolling, on desktops, tablets and phones. The home screen shows today's progress (a ring, a dot per puzzle and your streak, with a button to carry on) and a tile for each game with a drawing of it in its own colour and a **Today** button for its daily puzzle; each game has its own address (`/#/slide`, `/#/jigsaw`, `/#/sudoku`, `/#/cages`, `/#/sums`, `/#/garden`, `/#/light`, `/#/mines`, `/#/nonogram`, `/#/pipes`, `/#/dots`, `/#/bridges`, `/#/words`), its daily puzzle adds `/daily` (`/#/sudoku/daily`), and your stats are at `/#/stats`.

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build at http://127.0.0.1:4173 (installable, works offline) |
| `npm test` | Unit tests (every game's rules, generators and save validation; RNG; routing) |
| `npm run check:slide` | Browser checks for the sliding puzzle, including uploads on plain-http pages and removing pictures (needs `npm run dev` running) |
| `npm run check:jigsaw` | Browser checks for Jigsaw, including keyboard moves, a phone layout and touch drag (needs `npm run dev`) |
| `npm run check:sudoku` | Browser checks for the home screen and Sudoku (needs `npm run dev` running) |
| `npm run check:cages` | Browser checks for Math Cages, including a hard 6×6 and phone play (needs `npm run dev`) |
| `npm run check:garden` | Browser checks for Garden Plots, including drag-to-cross and touch (needs `npm run dev`) |
| `npm run check:mines` | Browser checks for Mine Finder, including touch long-press (needs `npm run dev`) |
| `npm run check:nonogram` | Browser checks for Nonogram, including picture puzzles (needs `npm run dev`) |
| `npm run check:pipes` | Browser checks for Pipe Connect, including touch long-press (needs `npm run dev`) |
| `npm run check:dots` | Browser checks for Link the Dots, including keyboard drawing and touch drag (needs `npm run dev`) |
| `npm run check:bridges` | Browser checks for Number Bridges, including keyboard building and touch drag (needs `npm run dev`) |
| `npm run check:light` | Browser checks for Lamplight, including keyboard marks and a dark-mode phone (needs `npm run dev`) |
| `npm run check:sums` | Browser checks for Cross Sums, including notes and the combinations helper (needs `npm run dev`) |
| `npm run check:words` | Browser checks for Word Search, including touch drag (needs `npm run dev`) |
| `npm run check:daily` | Browser checks for daily puzzles, streaks and the stats page (needs `npm run dev`) |
| `npm run check:guides` | Browser checks for the in-app guides on every puzzle, including phone layout (needs `npm run dev`) |
| `npm run check:layout` | Checks that every page fits the window with no scrolling at nine screen sizes, and the phone settings sheet (needs `npm run dev`) |
| `npm run check:all` | All browser checks in turn (dev server) |
| `npm run check:offline` | Install and offline checks against the production build (needs `npm run build` and `npm run preview`) |

The browser checks use `http://localhost:5173` by default; set `APP_URL` to point them elsewhere.

## Sliding Picture

Choose a sample or upload multiple pictures, choose a 3×3 through 6×6 grid, and click **Shuffle & play**. Click a tile next to the empty space, swipe it toward the gap, or use the arrow keys (only while a puzzle is in play; otherwise they scroll the page as usual). Complete the picture to reveal the missing piece. Tile numbers, picture preview, undo, and fullscreen (F / Escape) are available.

All shuffles are solvable. Easy, Medium, or Hard applies to the next shuffle. Optional synthesized sound effects start muted. After solving, enjoy the animated reveal and a celebration effect, then choose Play again or Next picture.

Uploads are center-cropped initially, with a crop editor for position and zoom. **Remove picture** (tap twice) deletes one of your own uploads; the sample pictures stay. Removed pictures stay removed even if another tab still had them open. Originals are resized to at most 1800 pixels for local storage; puzzle crops are at most 1200 pixels. Applying a crop resets the current puzzle. Changing the picture or grid resets the current game. Restart creates a fresh shuffle; undo counts as a move.

## Jigsaw

Drag pieces from the tray onto the board. A piece dropped within a third of a piece's width of its home snaps in and stays. A piece dropped beside one of its true neighbours, lined up within the same distance, fits onto it: fitted pieces form a group that moves as one, can fit onto more pieces or groups, and goes in as soon as any of its pieces is dropped near home. Dropped anywhere else, a piece stays where you leave it, on the board or in the tray. **Tidy tray** lays the single loose pieces out in rows, edge pieces first, and gathers any left on the board; fitted groups stay put. **Picture guide** (on by default) shows a faint copy of the picture on the board. A hint places one piece (with its group): corners first, then edges, then the piece with the most placed neighbours. Keyboard: N picks the top piece of the pile and then the next one down (Shift+N goes back up), arrows move it (and its group) a quarter of a piece, Shift+arrows a whole piece. On screens wider than 1000 px the settings sit in a row under the game, so the board and tray get the full width.

Pictures come from the shared library (upload your own in Sliding Picture). Easy is 16 pieces, Medium 36 (also the daily puzzle, using a sample picture chosen by the date), Hard 64. Each side between two pieces gets a classic tab, pointing one way or the other, with a little random variety in its position and size. The cut comes from the puzzle's seed, so it isn't saved: a save holds only where each piece is. The board is one SVG measured in piece widths. Each piece shows the picture through a clip path in its own shape. On wide screens the tray sits beside the board, on narrow ones below it. Loose pieces keep a plain position in piece widths (so dragging and keyboard nudges move freely between the tray and the board), and the save records which layout they were arranged for. When the screen switches layout, pieces in the tray move to the same relative spot in the new tray, and pieces on the board stay put.

## Sudoku

Select a cell, then tap a number or type 1–9. Arrow keys move the selection, Delete/Backspace clears a cell, **N** toggles notes mode (pencil marks), and Ctrl/Cmd+Z undoes. Placing a digit removes it from the notes in the same row, column and box. **Hint** fills the selected cell (or the most useful cell) with the correct digit. **Show conflicts** highlights repeated digits.

Every puzzle has exactly one solution and can be solved by logic alone, with no guessing:

- **Easy**: at least 36 clues; only "singles" are needed.
- **Medium**: as few clues as possible while still needing only singles.
- **Hard**: needs pointing/claiming and naked pairs as well.

A clue is only removed if the puzzle stays solvable by a human-style solver using that difficulty's techniques. That also proves the solution is unique. Puzzles come from a seeded random number generator, so a seed always produces the same puzzle. The timer only counts while the page is visible.

## Math Cages

Fill the grid so each row and column holds 1 to n once (n is the grid size). Thick lines outline the cages; each cage's label is its target and operation: **7+** adds to 7, **12×** multiplies to 12, **2−** two numbers that differ by 2, **3÷** one is three times the other. A number may repeat inside a cage if the repeats aren't in the same row or column. One-cell cages are filled in for you. Select a cell, then tap a number or type it; arrows move, **N** toggles notes, Delete clears and Ctrl/Cmd+Z undoes. **Show conflicts** marks repeated numbers and full cages that miss their target. A hint fills the selected cell, fixes a wrong number, or helps finish the nearest cage.

- **Easy**: 4×4 with +, − and ×.
- **Medium**: 5×5 with all four operations (also the daily puzzle).
- **Hard**: 6×6 with bigger cages, and always needs the advanced steps below.

Puzzles are generated from a seed: a random Latin square for the answer, random connected cages, and an operation for each. A puzzle is only used if a solver that reasons like a person can finish it: it keeps only cage fillings that fit, places numbers that have one cell left in a row or column, and on medium and hard also uses "every filling of this cage puts a 3 in this row, so no other cell in the row is 3" and pairs. Because every step is forced, the answer is unique. A separate brute-force count confirmed exactly one solution for every one of 300 benchmark puzzles. Generation takes under 1 ms for easy and medium, and about 17 ms typically (up to ~170 ms) for hard.

## Garden Plots

Plant exactly one flower in every row, every column and every coloured garden bed, and no two flowers may touch, not even diagonally. Tap a cell once to cross it out, twice to plant a flower, a third time to clear it; drag across cells to cross out several at once (one undo step). **Show blocked cells** dots the cells your flowers already rule out, and flowers that break a rule get a red outline. Keyboard: arrows move, Enter/Space cycles, X crosses, F plants, Delete clears, Ctrl/Cmd+Z undoes. A hint takes back a wrong flower, uncovers a crossed-out answer, or plants the flower in the bed with the fewest open cells.

- **Easy**: 6×6, solvable with the basic steps.
- **Medium**: 7×7 (also the daily puzzle).
- **Hard**: 8×8, always needs the advanced steps.

Each garden starts from a random layout of flowers (one per row and column, none touching), grows a connected bed around each flower, then reshapes the beds until no other layout fits: whenever a second solution exists, one of its flower cells moves into a neighbouring bed that already holds another of its flowers. The garden is then graded by a solver that reasons like a person. It plants a flower when a row, column or bed has one cell left, and uses confinement ("this bed fits in one row, so nothing else in that row"). Medium and Hard add lookahead ("a flower here would leave that bed empty") and confinement across two or three beds at once. An independent brute-force count confirmed exactly one solution for all 450 benchmark gardens. Generation takes a few milliseconds typically (worst case about 0.25 s for Hard). It's an original take on a classic grid-logic puzzle type, with its own name, flowers and look.

## Mine Finder

Tap any cell to begin; the first tap is always safe and opens an area. Each number shows how many mines touch that cell. Flag a mine with a right-click, a long press, **Flag** mode or the F key. Tapping a number whose mines are all flagged opens its other neighbours. Open every safe cell to win.

Mines are placed after the first tap. A layout is only used if a solver can clear the whole field without guessing, using the counting rules a person would: a number whose mines are all found, a number with exactly as many hidden neighbours as missing mines, comparing two overlapping numbers, and the total mine count. Because no guessing is ever needed, a loss is always a slip: **Undo mistake** takes it back (the count is shown). Easy is 9×9 with 10 mines, Medium 12×12 with 24, Hard 14×14 with 38.

## Nonogram

Each number is a run of filled cells in that row or column, in order, with at least one gap between runs. Tap or drag along a row or column to fill cells; **Cross** mode (or a right-drag) marks cells you know are empty. A clue turns pale when its line matches. Keyboard: arrows move, F fills, X crosses, Delete clears, Ctrl/Cmd+Z undoes. Hints fix a wrong mark first, otherwise they reveal a cell that line-by-line logic can deduce.

Sizes are 5×5, 10×10 and 15×15. Choose **From a picture** to turn a photo from the Sliding Picture library into a puzzle: the photo is sampled per cell, local contrast is kept (so you get shapes and edges, not just "sky above, sea below"), and about half the cells are filled. The photo fades in when you solve it. Every puzzle is checked with a line-by-line solver; if logic alone can't finish it, a few cells are shown from the start, so there is always exactly one solution and no guessing. When the squares would be smaller than 24 px (15×15 on a phone), a magnifier in the board's top corner zooms in to 30 px squares. The board then scrolls inside its frame, with the clues pinned to the top and left so you always see the ones for the squares on screen. Drag the clues or use two fingers to move around; a stroke dragged towards the edge scrolls on as it goes. The choice is remembered, and the board zooms out by itself when it's solved so you see the whole picture.

## Pipe Connect

Tap a tile to turn it a quarter turn clockwise. Water flows from the spring in the middle through every pipe that lines up; connect them all, with no open ends, to finish. Lock a tile you're sure of with a right-click, a long press or the L key. Keyboard: arrows move, Enter or R turns clockwise, Shift+R turns back, Ctrl/Cmd+Z undoes. A hint turns one tile to its solution orientation (preferring tiles next to the water) and locks it.

Each network is a random spanning tree (randomized Prim's, which gives lots of short branches) grown from the spring, then every tile is turned randomly. A board is solved when every cell has water and nothing leaks, so any arrangement that does that counts, not only the generated one. Sizes are 5×5, 7×7 and 9×9.

## Link the Dots

Drag from a dot to the other dot of the same colour and number. Lines go up, down, left and right, can't cross or share a square, and must fill the whole board; linking every pair with squares still empty isn't enough (the game says how many are left). Drag from a line's end to carry on, back along it to rub it out, or over another line to cut it (it comes back if you change your mind before letting go). Tap a dot, or press Delete, to clear its line. Each stroke is one undo step. Keyboard: arrows move, Enter or Space picks up a dot or line, arrows draw, Enter puts it down (reaching the partner dot puts it down too). A hint draws one line of the answer, finishing a line already on the right track first. Dots show their number as well as their colour.

- **Easy**: 5×5 with 4 or 5 pairs.
- **Medium**: 7×7 with 6 to 8 pairs (also the daily puzzle).
- **Hard**: 9×9 with 9 to 11 pairs.

Every board has exactly one answer. The generator starts from random dominoes and keeps joining the shortest path to a neighbouring path end, as long as the joined path never runs alongside itself. Random paths that touch themselves almost always leave a second way to fill the board (in a test, 6 of 769 such 7×7 boards had one answer). Boards whose paths don't touch themselves usually have one answer. A solver then grows every path from both of its dots, always at the end with the fewest choices, and prunes a step that leaves an empty square with fewer than two ways in, a pair whose ends can no longer meet, or an empty pocket that no pair can reach. It keeps a board only if it finds exactly one answer. The unit tests check that answer count against an independent brute force. Generation takes about 1 ms for Medium and 5 ms for Hard typically (rarely up to about 0.3 s), behind a short "Preparing…" state. It's an original take on the classic path-linking puzzle type, with its own name and look.

## Number Bridges

Drag from an island towards another to build a bridge; drag the same way again for a double, and a third time to take it away. Tapping a bridge does the same. Bridges run straight along rows and columns, can't cross, and two islands share at most two. An island turns green with exactly its number and gets a red ring with too many. Keyboard: arrows move between islands, Shift+arrow builds a bridge that way, Delete clears the island's bridges. A hint fixes one bridge, a wrong one first.

- **Easy**: 7×7 with 8 to 12 islands.
- **Medium**: 9×9 with 14 to 20 islands (also the daily puzzle).
- **Hard**: 12×12 with 24 to 34 islands.

Boards grow from one island: a bridge goes out from a random island in a random direction to a new island, never crossing or touching what's there, and a few extra bridges close loops. Each island's number is the bridges it ended up with. A solver keeps each link's possible bridge count (0 to 2) and narrows it with the reasoning a person uses: an island's number against what its links can still carry, bridges ruling out the links they cross, and no group of islands closing itself off. A board is kept only if that reasoning alone finds the answer, and a full search confirms there's no other. About half of all layouts qualify, so a board takes a millisecond or two. The unit tests check the solver's answer count against brute force on random small boards.

## Lamplight

Tap a white square for a lamp, again for a dot (a note that no lamp goes there), again to clear; right-click marks a dot. Lit squares glow, a lamp shining on another turns red, and a numbered wall fades when it has exactly its lamps beside it. Keyboard: arrows move (skipping walls), L places a lamp, X a dot, Delete clears, Enter cycles. A hint fixes one square.

- **Easy**: 7×7, solvable with the basic moves (lamps darken their lines, numbers that are full or need all their sides, squares with one way to be lit).
- **Medium**: 10×10 with fewer numbers; may need thinking one step ahead (also the daily puzzle).
- **Hard**: 13×13.

Walls are laid with a half-turn symmetry, the board is lit with random lamps, and every wall gets its number. Numbers are then removed one at a time, in random order, as long as the board still has one answer that the solver finds without guessing. Its "one step ahead" reasoning tries a lamp or a dot on each open square and rules out any that breaks a rule further on. The quick basic check runs first, so the slower one is needed only when it runs dry: a Hard board takes about 30 ms typically and under 0.3 s at worst. The unit tests check the solver against brute force on random small boards, with and without the step ahead.

## Cross Sums

Select a white square and tap a number (or type it). **Notes** pencils in possibilities, and entering a digit removes it from the notes along both of its runs. A digit repeated in a run turns red; a clue fades when its run is right and turns red when it can't add up. **Show combinations** (a helper, on by default) lists the digit sets that could still make the selected square's runs. Keyboard: arrows move (skipping dark squares), 1 to 9 enter, N toggles notes, Delete erases.

- **Easy**: 5×5 playing squares, runs of 2 to 4.
- **Medium**: 7×7, runs up to 5 (also the daily puzzle).
- **Hard**: 8×8.

The solver works like a person with the combination tables: for each run, only digit sets that make its sum and can actually be placed survive, and each square keeps only the digits that appear in one of those placements. A board is kept only if that alone fills every square, so it never needs a guess. Random fillings rarely qualify, so the generator repairs them: while the solver finds a second answer, it changes a digit where the two answers differ, and while the board needs a guess, it changes a digit that the combinations couldn't settle. Boards with plenty of walls (about 30%) and runs of at most 5 settle far more often than open ones. Generation takes about 40 to 150 ms typically and under half a second at worst. The unit tests check the solver against brute force on random small boards.

These three are original takes on classic puzzle types (bridge-building, lighting and number-crossword puzzles), with their own names and look.

## Word Search

Drag from a word's first letter to its last, or tap the first letter and then the last (either way round). Keyboard: arrows move, Enter marks each end, Escape cancels. A hint highlights the first letter of a word. Choose one of eight themes or "Surprise me".

Easy is 8×8 with 6 words running across or down; Medium is 11×11 with 9 words, adding diagonals; Hard is 14×14 with 12 words in any direction, including backwards. Words come from hand-written theme lists, so no dictionary is needed. The generator never picks two words where one contains the other (like RAIN and RAINBOW), checks that every word appears exactly once, and refills the filler letters if they accidentally spell a rude word in any direction. Filler letters are drawn mostly from the hidden words themselves so they blend in.

## Celebrations

Every solved puzzle ends with a celebration over the board: fireworks, confetti, drifting petals, rising bubbles, twinkling and shooting stars, or ripples spreading like water. The effect is picked at random, and never the same one twice in a row (the last one is remembered on the device). The effects are plain CSS animations of a few dozen small elements (`src/lib/celebrations.ts`, `src/styles/celebration.css`), they never block taps, and they're switched off when the device asks for reduced motion. For testing in development, `localStorage["celebration:force"]` can fix the effect (the Sliding Picture check uses it to measure the fireworks exactly).

## Daily puzzles and stats

Every game has a **daily puzzle**: switch between **Free play** and **Today's puzzle** at the top of any game, or press **Today** on the game's card on the home screen. The puzzle comes from a seed made from the game and the date, so everyone gets the same one on the same (local) date, with no server, and a new one arrives at midnight. Daily puzzles use fixed settings: Sudoku medium, Math Cages 5×5, Cross Sums 7×7, Garden Plots 7×7, Lamplight 10×10, Mine Finder medium (the middle cell starts open), Nonogram 10×10, Pipe Connect 7×7, Link the Dots 7×7, Number Bridges 9×9, Word Search medium with a theme chosen by the date, Sliding Picture 4×4 with one of the sample photos, and Jigsaw with 36 pieces of a sample photo. The daily puzzle is saved separately from free play, so you can switch back and forth without losing either one.

**Your stats** (`/#/stats`) counts every puzzle you finish: totals, solves, and best and average times per game and difficulty or size. It also shows your **streak** (days in a row with at least one daily puzzle solved; today not being done yet doesn't break it) and a five-week calendar of daily puzzles. Best times only count puzzles finished without hints or undone mistakes. A solve is never counted twice, even after a reload or with two tabs open. Stats can be reset from the stats page (it asks for a second tap).

## Install and offline

The production build is an installable web app. Open it once and every game, the sample pictures and the fonts are kept on the device, so it opens and plays with no connection. Chrome and Edge show an **Install** button in the header (and an install icon in the address bar); on iPhone and iPad use **Share → Add to Home Screen**. When a new version is published, an open app keeps the version it started with; the update applies the next time the app is opened.

Try it locally with `npm run build` and `npm run preview`, then open http://127.0.0.1:4173. Browsers only allow installing and offline mode on secure pages: `localhost`/`127.0.0.1` on this computer, or a site served over **HTTPS**. Opening the dev server from a phone over your Wi-Fi (plain http) works for playing, but can't install or go offline; to install on phones, publish the `dist` folder to any static host with HTTPS. Sample pictures use paths from the site root, so host it at the root of a domain or subdomain.

The service worker (`src/pwa/service-worker.js`) is only registered in production builds. The build step in `vite.config.ts` writes `sw.js` with the list of every built file. Icons are drawn by `node scripts/make-icons.mjs` from the header's puzzle glyph.

## Saving

Pictures, settings, stats and each game's current puzzle and today's daily puzzle (including the last 200 undo steps) are saved in IndexedDB on this browser and device. When the app is installed, it asks the browser to keep this data even when storage runs low. Each game has its own save, so switching games never loses progress. Refreshing restores the current game; time away is not counted. Clearing browser data removes saved progress. If storage is unavailable or full, the app shows a notice and remains playable in the current tab. Pictures saved from two open tabs are merged, so one tab can't remove pictures added in another.

## Adding a game

1. Create `src/games/<id>/` with a default-exported component that takes `GameProps` (`src/types/game.ts`). Keep the rules in plain TypeScript files with their own `*.test.ts`.
2. Add an entry to `src/games/registry.ts` (name, category, icon, save keys, progress function, help content, and a `lazy()` import of the component).
3. For daily puzzles and stats: accept the `daily` prop, keep today's puzzle in a `daily: { date, game }` field of the save (`lib/daily.ts` has `dailySeed`, `parseDaily` and `dailyFor`), show `DailyPanel` in place of the new-puzzle controls, and report finished puzzles with `useRecordSolve(solveOf(...))`.
4. Reuse the shared pieces: `useLoadedSave` and `useAutosave` for saving, `useGameTimer` for the clock, `useLongPress` for touch long-press, `PlayPreferences`/`Dropdown` for settings, the `.mode-switch` and `.tool-button` styles, `CompletionCelebration` for the finish, `usePuzzleSound` for sound, `lib/pictures.ts` for the picture library, and `lib/rng.ts` for seeded randomness.

Each game is loaded only when it is opened, so adding games doesn't slow down the home screen.

## Credits

Sample photographs are served locally and sourced from Unsplash. The fonts, Manrope and Barlow (both SIL Open Font License), are bundled from the `@fontsource` packages, so the app never contacts a font server.

## Look

The design is called **Midnight Garden**: deep navy with soft aurora light, glass panels, a colour per puzzle and gradient buttons. The dark theme ("Midnight") is the default; the sun button switches to **Daylight**, the same design on a light background, and the choice is remembered. All colours live in `src/styles/theme.css` as variables for both themes; `src/styles/midnight.css` styles the shared parts (header, panels, buttons, boards), `src/styles/home.css` the home screen and `src/styles/pages.css` the puzzle pages, stats and guides. Each puzzle has its own colour (`GAME_HUES` in `GameArt.tsx`): its page, badge, board glow, stat cards, selection and guide all take it. The stats page shows your totals, the last five weeks as a calendar, and a bar per puzzle (one colour, so the chart doesn't rely on 13 hues); tap a bar or use the list for that puzzle's times. The puzzle drawings on the home screen are in `src/components/GameArt.tsx`, and `node scripts/make-icons.mjs` redraws the app icons.
