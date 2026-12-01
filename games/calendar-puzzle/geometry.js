import { PIECES } from './data.js';

export function normalize(cells) {
  const minX = Math.min(...cells.map(c => c[0]));
  const minY = Math.min(...cells.map(c => c[1]));
  return cells.map(([x,y]) => [x-minX,y-minY]).sort((a,b) => a[1]-b[1] || a[0]-b[0]);
}
export const cellKey = cells => JSON.stringify(normalize(cells));
export const rotate = (cells, direction = 1) => normalize(cells.map(([x,y]) => direction === 1 ? [-y,x] : [y,-x]));
export const reflect = cells => normalize(cells.map(([x,y]) => [-x,y]));
export function orientations(cells) {
  const results = [];
  const seen = new Set();
  for (const start of [normalize(cells), reflect(cells)]) {
    let shape = start;
    for (let i = 0; i < 4; i++) {
      const key = cellKey(shape);
      if (!seen.has(key)) { seen.add(key); results.push(shape); }
      shape = rotate(shape);
    }
  }
  return results;
}
export const ORIENTATIONS = Object.fromEntries(PIECES.map(p => [p.id, orientations(p.cells)]));
export function transformedOrientation(id, orientation, operation) {
  const cells = ORIENTATIONS[id][orientation];
  const next = operation === 'flip' ? reflect(cells) : rotate(cells, operation === 'left' ? -1 : 1);
  return ORIENTATIONS[id].findIndex(c => cellKey(c) === cellKey(next));
}
export function absoluteCells(id, placement) {
  return ORIENTATIONS[id][placement.orientation].map(([x,y]) => [x+placement.x,y+placement.y]);
}

// Trace the actual perimeter; adjacent unit squares share no visible seam.
export function outline(cells, scale = 100) {
  const occupied = new Set(cells.map(c => c.join(',')));
  const edges = [];
  for (const [x,y] of cells) {
    if (!occupied.has(`${x},${y-1}`)) edges.push([[x,y],[x+1,y]]);
    if (!occupied.has(`${x+1},${y}`)) edges.push([[x+1,y],[x+1,y+1]]);
    if (!occupied.has(`${x},${y+1}`)) edges.push([[x+1,y+1],[x,y+1]]);
    if (!occupied.has(`${x-1},${y}`)) edges.push([[x,y+1],[x,y]]);
  }
  const remaining = new Map(edges.map(([a,b]) => [a.join(','), b]));
  let path = '';
  while (remaining.size) {
    const first = remaining.keys().next().value;
    let cursor = first;
    path += `M${first.split(',').map(n => Number(n)*scale).join(' ')} `;
    do {
      const next = remaining.get(cursor);
      remaining.delete(cursor);
      path += `L${next.map(n => n*scale).join(' ')} `;
      cursor = next.join(',');
    } while (cursor !== first);
    path += 'Z ';
  }
  return path.trim();
}
