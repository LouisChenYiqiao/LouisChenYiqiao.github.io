# Calendar Puzzle

## Access and controls

The standalone game lives at `/games/calendar-puzzle/`. The homepage links to it from **Little things**, after Notes and before the footer. The main navigation and hero are unchanged.

- Choose **Month**, **Day** and **Weekday** independently. Changing the month or day keeps the chosen weekday; short months clamp the day and February includes 29. **Today** restores the device's local date and weekday. Expand **Use a calendar date**, enter `YYYY-MM-DD` and choose **Apply date** to calculate the weekday from a real date. This field uses plain text so the operating system cannot insert localized date labels.
- Leave the highlighted month, day and weekday squares open. Cover the other 47 squares with all ten pieces.
- Drag with a mouse or touch, or select a piece, tap a board square, and confirm. In tap mode, the piece's lettered square is the anchor. A phone toolbar keeps transformations and confirmation within reach.
- Select a placed piece directly to edit it without returning it to the tray. Rotate, flip or tap a new square to preview changes, then choose **Apply changes** (or **Apply** in the phone toolbar). The lettered anchor stays in place when rotating or flipping. A blocked preview may be repositioned before confirmation; the saved board remains legal and unchanged until applied. **Cancel** discards the preview. Dragging still places immediately when valid and rolls back when invalid.
- **1-9, 0** select pieces A-J and start a placement preview. **Arrow keys** move one square, **R / Shift + R** rotate right / left, **F** flips, **Enter** applies, **Esc** cancels, and **Delete / Backspace** returns the selected piece. **Z / Y** undo / redo; Ctrl or Cmd + Z, Shift + Z and Y are supported too. Enter keeps a keyboard-selected piece active for further edits. Date fields, other text controls, native Enter actions and open dialogs keep their normal keyboard behavior. The desktop **Keyboard shortcuts** disclosure lists the controls.
- Undo and redo include placements, moves, transformations and restart. Restart requires confirmation.

## Answers for physical puzzles

**Reveal answer** is always available for a valid date. It computes a complete answer from an empty board, regardless of the current game layout. No start button, move count or waiting period is required.

Answers appear in a separate dialog. **Piece by piece** shows cumulative steps A through J. **Save full answer image** exports a complete PNG even when a partial step is on screen. Viewing or downloading an answer never replaces game state or awards completion. The game records that an answer was viewed, without restricting any features.

There is intentionally no current-position hint or fill-board button. The solver exposes separate complete and constrained-continuation APIs, so a future hint cannot accidentally mistake a player's dead end for an unsolvable date.

## Files and independence

All runtime files are in `games/calendar-puzzle/`:

| File | Responsibility |
| --- | --- |
| `index.html`, `game.css` | English interface, responsive layout, scoped security policy |
| `data.js` | Exact supplied board and pieces, with English labels |
| `geometry.js` | Normalization, unique rotations/reflections, shape perimeters |
| `rules.js` | Local dates, targets, placement checks and independent game completion |
| `state.js` | Undo/redo, versioned and validated browser saves |
| `interaction.js` | Non-mutating edit previews, stable letter anchors and bounded drag scrolling |
| `date-selection.js` | Independent puzzle dates, real calendar dates and compatible share links |
| `keyboard.js` | Shortcut mapping with input, dialog, composition and browser-modifier guards |
| `solver.js` | Algorithm X with Dancing Links and smallest-column selection |
| `solver-worker.js` | Background solving, verified answers and in-memory cache |
| `render.js` | SVG rendering and local PNG generation |
| `app.js` | UI, integer-coordinate drag/tap interaction, answer lifecycle |

No framework, dependency installation or bundling step is needed. Relative module and Worker URLs work within the subdirectory. No runtime resource is loaded from an external solution site or AI service. The page-specific policy permits same-origin modules and Workers; the homepage's policy is unchanged.

## Saves and date selection

`localStorage` key `louisqiao.calendar-puzzle.v1` contains version 1 records indexed by month, day and weekday. Placements, unplaced orientations, undo/redo history and answer-viewed status are saved. Up to 100 undo snapshots are retained. Invalid or incompatible entries are ignored. If browser storage fills, inactive histories are pruned while all boards and the current history are retained. Storage failure produces a visible notice and keeps the active in-memory game usable.

Date changes save the departing puzzle and restore the next one. Explicit choices are reflected in `month`, `day` and `weekday` URL parameters, preserving the selected puzzle on refresh. Earlier `date=YYYY-MM-DD&weekday=...` links remain supported. Existing version 1 saves are retained. A direct visit without query parameters starts with today's local date. Calendar arithmetic avoids UTC date-string conversions and supports leap days.

## Verification and maintenance

Run from the repository root:

```bash
npm test
npm run test:all-dates
```

For a Safari-compatible local preview, run `python3 scripts/preview.py` and open `http://127.0.0.1:8766/games/calendar-puzzle/`. The preview handler only removes HTTPS upgrading from loopback HTML responses and never modifies published files.

Tests cover exact areas and shape orientation counts, local-date edge cases, collision and rollback, transformations, moving a piece over its own previous cells, undo/redo/restart, valid and corrupt saves, different winning arrangements, all requested answer-entry states, constrained dead ends and solver timeout semantics. Pointer-anchor tests cover every cell and orientation at four render widths, with separate edge-scrolling checks. Regression tests cover independent date selection, short-month clamping, leap-day calendar input, legacy links, blocked edit previews, atomic undo after a rotate-and-move edit, and stable letter anchors through all transformations, keyboard-only placement and editing, shortcut guards, and bounded arrow-key movement.

The exhaustive script checks 366 valid month/day pairs times seven weekdays. Its oracle imports neither game rules nor game transformations: it independently reconstructs board boundaries, target cells and allowed transformations of the supplied originals, then verifies each returned covering. Do not replace this check with a comparison against one stored answer.

Also check desktop and phone widths in a browser: mouse and touch dragging, tap placement, cancellation, image download, refresh restoration, homepage entry location, direct game access and Worker requests. Keep the homepage, hosting configuration and external administration routes intact.

Publication follows the repository's existing `scripts/deploy.sh` workflow. All files are served directly by GitHub Pages; no Cloudflare deployment changes are needed.

Changed interface assets use a release query (`v=20261202.4`) in HTML and module imports to avoid mixing new markup with cached older scripts. Bump the query on changed assets and their importers when a future interface update requires them to ship together.
