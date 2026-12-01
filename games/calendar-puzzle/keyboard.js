export function shortcutForEvent(event, { editing = false, modal = false, nativeEnter = false } = {}) {
  if (editing || modal || event.altKey || event.isComposing || event.defaultPrevented) return null;
  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) {
    if (key === 'z') return { action: event.shiftKey ? 'redo' : 'undo' };
    if (key === 'y') return { action: 'redo' };
    return null;
  }
  if (/^[0-9]$/.test(key)) return { action: 'select', id: 'ABCDEFGHIJ'[key === '0' ? 9 : Number(key) - 1] };
  const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
  if (arrows[key]) return { action: 'move', dx: arrows[key][0], dy: arrows[key][1] };
  if (key === 'r') return { action: 'transform', operation: event.shiftKey ? 'left' : 'right' };
  if (key === 'f') return { action: 'transform', operation: 'flip' };
  if (key === 'enter' && !nativeEnter) return { action: 'apply' };
  if (key === 'escape') return { action: 'cancel' };
  if (key === 'delete' || key === 'backspace') return { action: 'return' };
  if (key === 'z') return { action: event.shiftKey ? 'redo' : 'undo' };
  if (key === 'y') return { action: 'redo' };
  return null;
}
