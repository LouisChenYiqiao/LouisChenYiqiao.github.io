# Calendar Puzzle

## Access and controls

The standalone game lives at `/games/calendar-puzzle/`. The homepage links to it from **Little things**, after Notes and before the footer. The main navigation and hero are unchanged.

- Choose a complete local date. Its weekday is calculated automatically; the weekday selector can override it. **Today** restores the device's local date and weekday.
- Leave the highlighted month, day and weekday squares open. Cover the other 47 squares with all ten pieces.
- Drag with a mouse or touch, or select a piece, tap a board square, and confirm. In tap mode, the piece's lettered square is the anchor. A phone toolbar keeps transformations and confirmation within reach.
- Rotate left or right, flip, or return the selected piece to the tray. Invalid moves and transformations preserve its previous legal position.
- R rotates right, Shift + R rotates left, F flips, and Esc cancels selection. Date and other text controls retain their normal keyboard behavior.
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
| `interaction.js` | Scale-independent pointer anchors and bounded drag scrolling |
| `solver.js` | Algorithm X with Dancing Links and smallest-column selection |
| `solver-worker.js` | Background solving, verified answers and in-memory cache |
| `render.js` | SVG rendering and local PNG generation |
| `app.js` | UI, integer-coordinate drag/tap interaction, answer lifecycle |

No framework, dependency installation or bundling step is needed. Relative module and Worker URLs work within the subdirectory. No runtime resource is loaded from an external solution site or AI service. The page-specific policy permits same-origin modules and Workers; the homepage's policy is unchanged.

## Saves and date selection

`localStorage` key `louisqiao.calendar-puzzle.v1` contains version 1 records indexed by month, day and weekday. Placements, unplaced orientations, undo/redo history and answer-viewed status are saved. Up to 100 undo snapshots are retained. Invalid or incompatible entries are ignored. If browser storage fills, inactive histories are pruned while all boards and the current history are retained. Storage failure produces a visible notice and keeps the active in-memory game usable.

Date changes save the departing puzzle and restore the next one. Explicit date and weekday choices are reflected in URL query parameters, preserving the selected puzzle on refresh. A direct visit without query parameters starts with today's local date. Calendar arithmetic avoids UTC date-string conversions and supports leap days.

## Verification and maintenance

Run from the repository root:

```bash
npm test
npm run test:all-dates
```

For a Safari-compatible local preview, run `python3 scripts/preview.py` and open `http://127.0.0.1:8766/games/calendar-puzzle/`. The preview handler only removes HTTPS upgrading from loopback HTML responses and never modifies published files.

Tests cover exact areas and shape orientation counts, local-date edge cases, collision and rollback, transformations, moving a piece over its own previous cells, undo/redo/restart, valid and corrupt saves, different winning arrangements, all requested answer-entry states, constrained dead ends and solver timeout semantics. Pointer-anchor tests cover every cell and orientation at four render widths, with separate edge-scrolling checks.

The exhaustive script checks 366 valid month/day pairs times seven weekdays. Its oracle imports neither game rules nor game transformations: it independently reconstructs board boundaries, target cells and allowed transformations of the supplied originals, then verifies each returned covering. Do not replace this check with a comparison against one stored answer.

Also check desktop and phone widths in a browser: mouse and touch dragging, tap placement, cancellation, image download, refresh restoration, homepage entry location, direct game access and Worker requests. Keep the homepage, hosting configuration and external administration routes intact.

Publication follows the repository's existing `scripts/deploy.sh` workflow. All files are served directly by GitHub Pages; no Cloudflare deployment changes are needed.
