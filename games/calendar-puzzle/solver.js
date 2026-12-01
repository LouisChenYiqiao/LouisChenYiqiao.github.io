import { PIECES, CELL_INDEX } from './data.js';
import { ORIENTATIONS, absoluteCells } from './geometry.js';
import { emptyPieces, validPieces, isComplete, solutionPieces } from './rules.js';

// All placements use integer coordinates. Columns 0..49 are cells; 50..59 are pieces.
export const CATALOG = PIECES.flatMap((piece, pieceIndex) => ORIENTATIONS[piece.id].flatMap((cells,orientation) => {
  const placements = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) {
    const indices = cells.map(([dx,dy]) => CELL_INDEX.get(`${x+dx},${y+dy}`));
    if (indices.every(i => i !== undefined)) placements.push({id:piece.id,orientation,x,y,columns:[...indices,50+pieceIndex]});
  }
  return placements;
}));

function exactCover(level, fixed, {budgetMs = Infinity, maxNodes = Infinity, skipSolutions = 0} = {}) {
  const start = performance.now();
  if (!validPieces(level,fixed)) return {status:'invalid',nodes:0};
  const excluded = new Set(level.targets.map(c => CELL_INDEX.get(c.join(','))));
  const seed = [];
  PIECES.forEach((p,i) => {
    const placement = fixed[p.id];
    if (placement.x !== null) {
      seed.push({id:p.id,...placement});
      excluded.add(50+i);
      absoluteCells(p.id,placement).forEach(c => excluded.add(CELL_INDEX.get(c.join(','))));
    }
  });
  const rows = CATALOG.filter(p => p.columns.every(c => !excluded.has(c)));
  const capacity = 61 + rows.reduce((sum,r) => sum+r.columns.length,0);
  const left = new Int32Array(capacity), right = new Int32Array(capacity), up = new Int32Array(capacity), down = new Int32Array(capacity), column = new Int32Array(capacity), row = new Int32Array(capacity), size = new Int32Array(61);
  let previous = 0;
  for (let i = 1; i <= 60; i++) {
    up[i] = down[i] = i;
    if (!excluded.has(i-1)) { left[i] = previous; right[previous] = i; previous = i; }
  }
  right[previous] = 0; left[0] = previous;
  let node = 61;
  rows.forEach((placement,rowIndex) => {
    const first = node;
    placement.columns.forEach(c => {
      const header = c+1;
      column[node] = header; row[node] = rowIndex;
      up[node] = up[header]; down[node] = header;
      down[up[header]] = node; up[header] = node; size[header]++;
      left[node] = node-1; right[node] = node+1; node++;
    });
    left[first] = node-1; right[node-1] = first;
  });
  function cover(c) {
    right[left[c]] = right[c]; left[right[c]] = left[c];
    for (let i = down[c]; i !== c; i = down[i]) for (let j = right[i]; j !== i; j = right[j]) {
      down[up[j]] = down[j]; up[down[j]] = up[j]; size[column[j]]--;
    }
  }
  function uncover(c) {
    for (let i = up[c]; i !== c; i = up[i]) for (let j = left[i]; j !== i; j = left[j]) {
      size[column[j]]++; down[up[j]] = j; up[down[j]] = j;
    }
    right[left[c]] = c; left[right[c]] = c;
  }
  let nodes = 0, timedOut = false, skipped = 0;
  const chosen = [];
  function search() {
    nodes++;
    if (nodes > maxNodes || ((nodes & 255) === 0 && performance.now()-start > budgetMs)) { timedOut = true; return false; }
    if (!right[0]) { if (skipped++ < skipSolutions) return false; return true; }
    let c = right[0];
    for (let i = right[c]; i; i = right[i]) if (size[i] < size[c]) c = i;
    if (!size[c]) return false;
    cover(c);
    for (let r = down[c]; r !== c; r = down[r]) {
      chosen.push(row[r]);
      for (let j = right[r]; j !== r; j = right[j]) cover(column[j]);
      if (search()) return true;
      for (let j = left[r]; j !== r; j = left[j]) uncover(column[j]);
      chosen.pop();
      if (timedOut) break;
    }
    uncover(c);
    return false;
  }
  const solved = search();
  const result = {status:solved?'solved':timedOut?'incomplete':'unsatisfiable',nodes,elapsedMs:performance.now()-start};
  if (solved) {
    result.placements = [...seed,...chosen.map(i => {
      const {id,orientation,x,y} = rows[i]; return {id,orientation,x,y};
    })].sort((a,b) => a.id.localeCompare(b.id));
    if (!isComplete(level,solutionPieces(result.placements))) throw new Error('Solver produced an invalid covering');
  }
  return result;
}

// Full answers deliberately have no player-layout argument.
export const solveComplete = (level, options) => exactCover(level,emptyPieces(),options);
// A separate API for constrained continuation; a dead end is not a date-level failure.
export const solveContinuation = (level, pieces, options) => exactCover(level,pieces,options);
