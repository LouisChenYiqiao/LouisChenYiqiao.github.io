import assert from 'node:assert/strict';

// An independent oracle, deliberately not importing game rules or transformations.
const ORIGINALS = [
  [[0,0],[1,0],[2,0],[3,0]],
  [[0,0],[1,0],[2,0],[2,1]],
  [[1,0],[2,0],[0,1],[1,1]],
  [[0,0],[0,1],[0,2],[0,3],[1,3]],
  [[0,0],[0,1],[1,1],[1,2],[1,3]],
  [[0,0],[1,0],[0,1],[1,1],[0,2]],
  [[0,0],[1,0],[2,0],[1,1],[1,2]],
  [[0,0],[2,0],[0,1],[1,1],[2,1]],
  [[0,0],[0,1],[0,2],[1,2],[2,2]],
  [[2,0],[0,1],[1,1],[2,1],[0,2]]
];
const canonical = cells => {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  return cells.map(([x,y]) => `${x-Math.min(...xs)},${y-Math.min(...ys)}`).sort().join(';');
};
const legalShapes = ORIGINALS.map(cells => {
  const forms = new Set();
  for (const mirror of [-1,1]) {
    let form = cells.map(([x,y]) => [x*mirror,y]);
    for (let n=0;n<4;n++) { forms.add(canonical(form)); form=form.map(([x,y])=>[y,-x]); }
  }
  return forms;
});
export function independentCheck(month,day,weekday,placements) {
  const board = new Set();
  for (let y=0;y<8;y++) for(let x=0;x<7;x++) if ((y<2&&x<6)||(y>=2&&y<=6)||(y===7&&x>=4)) board.add(`${x},${y}`);
  assert.equal(board.size,50);
  const targets = new Set([
    `${(month-1)%6},${month>6?1:0}`,
    `${(day-1)%7},${2+Math.floor((day-1)/7)}`,
    weekday<=3?`${weekday+3},6`:`${weekday},7`
  ]);
  assert.equal(placements.length,10);
  const used = new Set(), covered = new Set();
  for (const {id,cells} of placements) {
    const index = id.charCodeAt(0)-65;
    assert(index>=0 && index<10 && !used.has(id),'Each original piece must occur once');
    used.add(id);
    assert.equal(cells.length,ORIGINALS[index].length);
    assert(legalShapes[index].has(canonical(cells)),`Incorrect shape for ${id}`);
    for (const [x,y] of cells) {
      assert(Number.isInteger(x)&&Number.isInteger(y));
      const key=`${x},${y}`;
      assert(board.has(key),`Outside board: ${key}`);
      assert(!targets.has(key),`Target covered: ${key}`);
      assert(!covered.has(key),`Overlap: ${key}`);
      covered.add(key);
    }
  }
  assert.equal(covered.size,47);
  for (const cell of board) assert.equal(covered.has(cell),!targets.has(cell));
  return true;
}
