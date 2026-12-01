import { emptyPieces, validPieces, canPlace, isComplete, makeLevel } from './rules.js';
import { transformedOrientation } from './geometry.js';

const clone = value => JSON.parse(JSON.stringify(value));
export const SAVE_KEY = 'louisqiao.calendar-puzzle.v1';
export const SAVE_VERSION = 1;
export class Game {
  constructor(level, saved) {
    this.level = level;
    this.pieces = saved && validPieces(level,saved.pieces) ? clone(saved.pieces) : emptyPieces();
    this.past = this.checkedHistory(saved?.past);
    this.future = this.checkedHistory(saved?.future);
    this.viewedAnswer = saved?.viewedAnswer === true;
  }
  checkedHistory(history) {
    return Array.isArray(history) && history.length <= 100 && history.every(s => validPieces(this.level,s)) ? clone(history) : [];
  }
  commit(next) {
    if (!validPieces(this.level,next) || JSON.stringify(next) === JSON.stringify(this.pieces)) return false;
    this.past.push(clone(this.pieces));
    if (this.past.length > 100) this.past.shift();
    this.future = [];
    this.pieces = clone(next);
    return true;
  }
  place(id, placement) {
    if (!canPlace(this.level,this.pieces,id,placement)) return false;
    const {orientation,x,y}=placement;
    return this.commit({...this.pieces,[id]:{orientation,x,y}});
  }
  transform(id, operation) {
    const old = this.pieces[id];
    if (!old) return false;
    const next = {...old,orientation:transformedOrientation(id,old.orientation,operation)};
    if (next.x !== null && !canPlace(this.level,this.pieces,id,next)) return false;
    return this.commit({...this.pieces,[id]:next});
  }
  retrieve(id) {
    if (!this.pieces[id]) return false;
    return this.commit({...this.pieces,[id]:{...this.pieces[id],x:null,y:null}});
  }
  undo() {
    if (!this.past.length) return false;
    this.future.push(clone(this.pieces)); this.pieces = this.past.pop(); return true;
  }
  redo() {
    if (!this.future.length) return false;
    this.past.push(clone(this.pieces)); this.pieces = this.future.pop(); return true;
  }
  restart() { return this.commit(emptyPieces()); }
  get complete() { return isComplete(this.level,this.pieces); }
  snapshot() { return clone({pieces:this.pieces,past:this.past,future:this.future,viewedAnswer:this.viewedAnswer}); }
}

export function loadArchive(storage) {
  try {
    const value = JSON.parse(storage.getItem(SAVE_KEY));
    if (value?.version !== SAVE_VERSION || !value.levels || typeof value.levels !== 'object' || Array.isArray(value.levels)) return {version:SAVE_VERSION,levels:{}};
    const levels = {};
    for (const [key,saved] of Object.entries(value.levels).slice(-2562)) {
      const numbers = key.split('-').map(Number);
      if (numbers.length !== 3) continue;
      try {
        const level = makeLevel(...numbers);
        if (level.key === key && validPieces(level,saved?.pieces)) levels[key] = new Game(level,saved).snapshot();
      } catch { /* Ignore invalid entries, while retaining other levels. */ }
    }
    return {version:SAVE_VERSION,levels};
  } catch { return {version:SAVE_VERSION,levels:{}}; }
}
export function saveGame(storage, archive, game) {
  archive.levels[game.level.key] = game.snapshot();
  try { storage.setItem(SAVE_KEY,JSON.stringify(archive)); return true; }
  catch {
    // Under quota pressure, retain every board and the active undo history.
    // Only old inactive histories are expendable.
    for (const [key,saved] of Object.entries(archive.levels)) {
      if (key !== game.level.key) { saved.past=[]; saved.future=[]; }
    }
    try { storage.setItem(SAVE_KEY,JSON.stringify(archive)); return true; }
    catch { return false; }
  }
}
