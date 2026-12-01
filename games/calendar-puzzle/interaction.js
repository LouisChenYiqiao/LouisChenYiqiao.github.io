import { ORIENTATIONS, transformedOrientation } from './geometry.js';
import { canPlace } from './rules.js';
import { BOARD_CELLS } from './data.js';

// Drafts never modify the saved board. Even a blocked rotation may be moved
// somewhere legal before the whole edit is committed as one undoable change.
export function placementPreview(level, pieces, id, placement) {
  const { orientation, x, y } = placement;
  const [ax, ay] = ORIENTATIONS[id][orientation][0];
  return { id, orientation, x, y, anchorX: x + ax, anchorY: y + ay,
    valid: canPlace(level, pieces, id, { orientation, x, y }) };
}

export function transformPreview(level, pieces, id, placement, operation) {
  const before = placementPreview(level, pieces, id, placement);
  const orientation = transformedOrientation(id, placement.orientation, operation);
  const next = anchoredPlacement(orientation, ORIENTATIONS[id][orientation][0], before.anchorX, before.anchorY);
  return placementPreview(level, pieces, id, next);
}

export function keyboardPreview(level, pieces, id) {
  const piece = pieces[id];
  if (piece.x !== null) return placementPreview(level, pieces, id, piece);
  const anchor = ORIENTATIONS[id][piece.orientation][0];
  const options = BOARD_CELLS.map(({ x, y }) => placementPreview(level, pieces, id, anchoredPlacement(piece.orientation, anchor, x, y)));
  return options.find(p => p.valid) || options[0];
}

export function movePreview(level, pieces, id, placement, dx, dy) {
  const before = placementPreview(level, pieces, id, placement);
  const x = Math.max(0, Math.min(6, before.anchorX + dx));
  const y = Math.max(0, Math.min(7, before.anchorY + dy));
  return placementPreview(level, pieces, id, anchoredPlacement(before.orientation, ORIENTATIONS[id][before.orientation][0], x, y));
}

// Rendering dimensions never enter the stored puzzle state.
export function pointerToGrid(rect,clientX,clientY) {
  return {
    x:Math.floor(((clientX-rect.left)/rect.width*712-6)/100),
    y:Math.floor(((clientY-rect.top)/rect.height*812-6)/100),
    inside:clientX>=rect.left&&clientX<=rect.right&&clientY>=rect.top&&clientY<=rect.bottom,
    cellSize:rect.width/712*100
  };
}
export function anchoredPlacement(orientation,anchor,cellX,cellY) {
  return {orientation,x:cellX-anchor[0],y:cellY-anchor[1]};
}
export function dragScrollSpeed(clientY,height) {
  if(clientY<70) return -Math.min(18,(70-clientY)*.45);
  if(clientY>height-70) return Math.min(18,(clientY-height+70)*.45);
  return 0;
}
