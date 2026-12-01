import { BOARD_CELLS, CELL_INDEX, PIECES, MONTHS, WEEKDAYS } from './data.js';
import { ORIENTATIONS, absoluteCells } from './geometry.js';

export const isLeapYear = year => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
export const daysInMonth = (year, month) => [31,isLeapYear(year)?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
export function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year,month,day] = value.split('-').map(Number);
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year,month)) return null;
  return {year,month,day};
}
export function localDateString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4,'0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function weekdayForDate(value) {
  const parts = parseDate(value);
  if (!parts) return null;
  const date = new Date(0);
  date.setFullYear(parts.year, parts.month-1, parts.day);
  date.setHours(12,0,0,0);
  return date.getDay();
}
export function makeLevel(month, day, weekday) {
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > daysInMonth(2000,month) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new Error('Invalid level');
  const monthCell = [(month-1)%6, Math.floor((month-1)/6)];
  const dayCell = [(day-1)%7, 2+Math.floor((day-1)/7)];
  const weekdayCell = weekday < 4 ? [3+weekday,6] : [weekday,7];
  const targets = [monthCell,dayCell,weekdayCell];
  return {month,day,weekday,key:`${month}-${day}-${weekday}`,targets,targetSet:new Set(targets.map(c => c.join(','))),labels:[MONTHS[month-1],String(day),WEEKDAYS[weekday]]};
}
export function emptyPieces() {
  return Object.fromEntries(PIECES.map(p => [p.id,{orientation:0,x:null,y:null}]));
}
export function isPlacement(value, id) {
  return value && Number.isInteger(value.orientation) && value.orientation >= 0 && value.orientation < ORIENTATIONS[id].length && ((value.x === null && value.y === null) || (Number.isInteger(value.x) && Number.isInteger(value.y)));
}
export function canPlace(level, pieces, id, placement) {
  if (!ORIENTATIONS[id] || !isPlacement(placement,id) || placement.x === null) return false;
  const occupied = new Set();
  for (const piece of PIECES) {
    if (piece.id === id || pieces[piece.id]?.x == null) continue;
    for (const cell of absoluteCells(piece.id,pieces[piece.id])) occupied.add(cell.join(','));
  }
  return absoluteCells(id,placement).every(cell => {
    const key = cell.join(',');
    return CELL_INDEX.has(key) && !level.targetSet.has(key) && !occupied.has(key);
  });
}
export function validPieces(level, pieces) {
  if (!pieces || typeof pieces !== 'object' || Object.keys(pieces).length !== 10) return false;
  return PIECES.every(p => isPlacement(pieces[p.id],p.id)) && PIECES.every(p => pieces[p.id].x === null || canPlace(level,pieces,p.id,pieces[p.id]));
}
export function isComplete(level, pieces) {
  if (!validPieces(level,pieces) || PIECES.some(p => pieces[p.id].x === null)) return false;
  const covered = new Set(PIECES.flatMap(p => absoluteCells(p.id,pieces[p.id]).map(c => c.join(','))));
  return covered.size === 47 && BOARD_CELLS.every(({x,y}) => level.targetSet.has(`${x},${y}`) !== covered.has(`${x},${y}`));
}
export function solutionPieces(placements) {
  const pieces = emptyPieces();
  for (const {id,orientation,x,y} of placements) pieces[id] = {orientation,x,y};
  return pieces;
}
