import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_CELLS, PIECES } from '../games/calendar-puzzle/data.js';
import { ORIENTATIONS, rotate, reflect, cellKey, transformedOrientation, absoluteCells } from '../games/calendar-puzzle/geometry.js';
import { makeLevel, emptyPieces, canPlace, validPieces, isComplete, solutionPieces, parseDate, weekdayForDate, localDateString } from '../games/calendar-puzzle/rules.js';
import { Game, loadArchive, saveGame, SAVE_KEY } from '../games/calendar-puzzle/state.js';
import { solveComplete, solveContinuation } from '../games/calendar-puzzle/solver.js';
import { independentCheck } from './calendar-independent-check.js';
import { pointerToGrid, anchoredPlacement, dragScrollSpeed, placementPreview, transformPreview, keyboardPreview, movePreview } from '../games/calendar-puzzle/interaction.js';
import { puzzleSelection, calendarSelection, initialSelection, selectionQuery } from '../games/calendar-puzzle/date-selection.js';
import { shortcutForEvent } from '../games/calendar-puzzle/keyboard.js';

const level=makeLevel(12,2,3);
const solved=solveComplete(level);
const complete=solutionPieces(solved.placements);
const storage=()=>({value:null,getItem(){return this.value;},setItem(key,value){assert.equal(key,SAVE_KEY);this.value=value;}});

test('exact supplied areas, shapes and unique orientations',()=>{
  assert.equal(BOARD_CELLS.length,50);
  assert.deepEqual(PIECES.map(p=>p.cells.length),[4,4,4,5,5,5,5,5,5,5]);
  assert.equal(PIECES.reduce((s,p)=>s+p.cells.length,0),47);
  assert.deepEqual(Object.values(ORIENTATIONS).map(a=>a.length),[2,8,4,8,8,8,4,4,4,4]);
  for(const p of PIECES) for(const cells of ORIENTATIONS[p.id]) {
    assert.equal(cellKey(rotate(rotate(rotate(rotate(cells))))),cellKey(cells));
    assert.equal(cellKey(reflect(reflect(cells))),cellKey(cells));
    assert.equal(new Set(ORIENTATIONS[p.id].map(cellKey)).size,ORIENTATIONS[p.id].length);
    for(const operation of ['left','right','flip']) assert(transformedOrientation(p.id,ORIENTATIONS[p.id].indexOf(cells),operation)>=0);
  }
  independentCheck(12,2,3,solved.placements.map(p=>({id:p.id,cells:absoluteCells(p.id,p)})));
});
test('local dates, leap years, invalid dates and manually independent weekdays',()=>{
  assert(parseDate('2000-02-29')); assert(parseDate('2024-02-29'));
  assert.equal(parseDate('1900-02-29'),null); assert.equal(parseDate('2026-02-29'),null);
  assert.equal(parseDate('2026-04-31'),null); assert.equal(parseDate('2026-13-01'),null);
  assert.equal(weekdayForDate('2026-11-29'),0); assert.equal(weekdayForDate('2026-12-02'),3);
  assert.equal(weekdayForDate('2024-02-29'),4);
  const local = new Date(2026,11,2,0,1); assert.equal(localDateString(local),'2026-12-02');
  assert.deepEqual(makeLevel(2,29,6).targets,[[1,0],[0,6],[6,7]]);
});
test('independent date selectors preserve weekdays, clamp short months and restore old/new links',()=>{
  for(let weekday=0;weekday<7;weekday++) {
    assert.equal(puzzleSelection(2,31,weekday).key,`2-29-${weekday}`);
    assert.equal(puzzleSelection(4,31,weekday).key,`4-30-${weekday}`);
    for(let month=1;month<=12;month++) for(let day=1;day<=31;day++) {
      const selected=puzzleSelection(month,day,weekday);
      assert.equal(selected.weekday,weekday);
      assert.deepEqual(initialSelection(new URLSearchParams(selectionQuery(selected))),selected);
    }
  }
  assert.equal(calendarSelection('2024-02-29').key,'2-29-4');
  assert.equal(calendarSelection('2026-02-29'),null);
  assert.equal(calendarSelection('2026-11-29').key,'11-29-0');
  assert.equal(initialSelection(new URLSearchParams('date=2026-12-02&weekday=0')).key,'12-2-0');
  assert.equal(initialSelection(new URLSearchParams('month=2&day=29&weekday=6')).key,'2-29-6');
  assert.equal(initialSelection(new URLSearchParams('month=99&day=-1'),'2026-12-02').key,'12-2-3');
});
test('placed pieces can rotate through blocked drafts, move over themselves, and commit once',()=>{
  const game=new Game(level);
  game.place('A',{orientation:0,x:0,y:5});
  const original=game.snapshot();
  const rotated=transformPreview(level,game.pieces,'A',game.pieces.A,'right');
  assert.equal(rotated.valid,false); // Vertical piece extends past the board.
  assert.deepEqual(game.snapshot(),original); // A blocked draft never changes or saves the board.
  const moved=placementPreview(level,game.pieces,'A',{...rotated,x:0,y:3});
  assert(moved.valid); // Includes its old cell at (0, 5).
  assert(game.place('A',moved));
  assert.equal(game.past.length,original.past.length+1);
  assert.equal(game.pieces.A.x,0);assert.equal(game.pieces.A.y,3);
  assert(game.undo());assert.deepEqual(game.pieces,original.pieces);
  assert(game.redo());assert.equal(game.pieces.A.orientation,moved.orientation);
  const unchanged=game.snapshot();
  transformPreview(level,game.pieces,'A',game.pieces.A,'left'); // Cancel by discarding a draft.
  assert.deepEqual(game.snapshot(),unchanged);
  const beforeAnswer=game.snapshot();solveComplete(game.level);assert.deepEqual(game.snapshot(),beforeAnswer);
});
test('draft transformations preserve the lettered anchor for every orientation',()=>{
  const pieces=emptyPieces();
  for(const piece of PIECES) for(let orientation=0;orientation<ORIENTATIONS[piece.id].length;orientation++) {
    const start=placementPreview(level,pieces,piece.id,{orientation,x:2,y:3});
    for(const operation of ['left','right','flip']) {
      const next=transformPreview(level,pieces,piece.id,start,operation);
      assert.equal(next.anchorX,start.anchorX);assert.equal(next.anchorY,start.anchorY);
      const [ax,ay]=ORIENTATIONS[piece.id][next.orientation][0];
      assert.equal(next.x+ax,start.anchorX);assert.equal(next.y+ay,start.anchorY);
    }
  }
});
test('keyboard commands cover selection and editing without stealing text or browser shortcuts',()=>{
  for(let i=0;i<10;i++) assert.deepEqual(shortcutForEvent({key:String((i+1)%10)}),{action:'select',id:'ABCDEFGHIJ'[i]});
  assert.deepEqual(shortcutForEvent({key:'ArrowLeft'}),{action:'move',dx:-1,dy:0});
  assert.deepEqual(shortcutForEvent({key:'R',shiftKey:true}),{action:'transform',operation:'left'});
  assert.deepEqual(shortcutForEvent({key:'f'}),{action:'transform',operation:'flip'});
  assert.equal(shortcutForEvent({key:'Enter'}).action,'apply');
  assert.equal(shortcutForEvent({key:'Delete'}).action,'return');
  assert.equal(shortcutForEvent({key:'Escape'}).action,'cancel');
  assert.equal(shortcutForEvent({key:'z',metaKey:true}).action,'undo');
  assert.equal(shortcutForEvent({key:'Z',ctrlKey:true,shiftKey:true}).action,'redo');
  assert.equal(shortcutForEvent({key:'y',ctrlKey:true}).action,'redo');
  for(const key of ['1','r','f','ArrowLeft','Enter','Backspace','z']) {
    assert.equal(shortcutForEvent({key},{editing:true}),null);
    assert.equal(shortcutForEvent({key},{modal:true}),null);
    assert.equal(shortcutForEvent({key,altKey:true}),null);
    assert.equal(shortcutForEvent({key,isComposing:true}),null);
    assert.equal(shortcutForEvent({key,defaultPrevented:true}),null);
  }
  assert.equal(shortcutForEvent({key:'r',metaKey:true}),null);
  assert.equal(shortcutForEvent({key:'1',ctrlKey:true}),null);
  assert.equal(shortcutForEvent({key:'Enter'},{nativeEnter:true}),null);
});
test('keyboard-only placement, repeated movement, rotation and undo preserve integer state',()=>{
  const game=new Game(level),original=game.snapshot();
  let preview=keyboardPreview(level,game.pieces,'A');
  assert(preview.valid);
  for(let i=0;i<3;i++) preview=movePreview(level,game.pieces,'A',preview,0,1);
  preview=transformPreview(level,game.pieces,'A',preview,'right');
  assert(preview.valid);assert.deepEqual(game.snapshot(),original);
  assert(game.place('A',preview));assert.equal(game.past.length,1);
  assert(game.undo());assert.deepEqual(game.pieces,original.pieces);assert(game.redo());
  preview=keyboardPreview(level,game.pieces,'A');
  for(let i=0;i<50;i++) preview=movePreview(level,game.pieces,'A',preview,-1,-1);
  assert.equal(preview.anchorX,0);assert.equal(preview.anchorY,0);
  for(let i=0;i<50;i++) preview=movePreview(level,game.pieces,'A',preview,1,1);
  assert.equal(preview.anchorX,6);assert.equal(preview.anchorY,7);
  assert.equal(preview.valid,false);assert.equal(game.pieces.A.y,3);
});
test('collision, boundary and targets; moves exclude the piece itself',()=>{
  const game=new Game(level);
  assert(game.place('A',{orientation:0,x:0,y:3}));
  assert(canPlace(level,game.pieces,'A',{orientation:0,x:1,y:3}));
  assert(game.place('A',{orientation:0,x:1,y:3}));
  const before=game.snapshot();
  for(const p of [{orientation:0,x:5,y:3},{orientation:0,x:0,y:2},{orientation:0,x:-1,y:3}]) assert.equal(game.place('A',p),false);
  assert.equal(game.place('B',{orientation:0,x:0,y:3}),false);
  assert.deepEqual(game.snapshot(),before);
  assert(game.retrieve('A')); assert.equal(game.pieces.A.x,null);
});
test('transforms use real coordinates, reject blocked board transformations, and undo',()=>{
  const game=new Game(level);
  assert(game.transform('B','right')); assert.notEqual(game.pieces.B.orientation,0);
  assert(game.transform('B','flip')); assert(game.undo()); assert(game.undo());
  assert.deepEqual(game.pieces,emptyPieces());
  assert(game.place('A',{orientation:0,x:0,y:5}));
  const before=game.snapshot();
  assert.equal(game.transform('A','right'),false); assert.deepEqual(game.snapshot(),before);
});
test('undo, redo, restart and full archive restoration including unplaced orientations',()=>{
  const game=new Game(level); const store=storage(); const archive=loadArchive(store);
  game.transform('J','right'); game.place('A',{orientation:0,x:0,y:3});
  const before=game.snapshot(); game.retrieve('A'); game.undo();
  saveGame(store,archive,game);
  const restored=new Game(level,loadArchive(store).levels[level.key]);
  assert.deepEqual(restored.snapshot(),game.snapshot());
  assert(restored.redo()); assert.equal(restored.pieces.A.x,null); assert(restored.undo());
  assert.deepEqual(restored.pieces,before.pieces);
  assert(restored.restart()); assert.deepEqual(restored.pieces,emptyPieces());
  assert(restored.undo()); assert.deepEqual(restored.pieces,before.pieces);
  assert.equal(validPieces(level,restored.pieces),true);
});
test('corrupt, incompatible and illegal saves recover safely',()=>{
  const store=storage();
  for(const value of ['{broken','null','{"version":99,"levels":{}}','{"version":1,"levels":null}']) { store.value=value; assert.deepEqual(loadArchive(store).levels,{}); }
  const bad=emptyPieces(); bad.A={orientation:999,x:0,y:0};
  store.value=JSON.stringify({version:1,levels:{[level.key]:{pieces:bad}}});
  assert.deepEqual(loadArchive(store).levels,{});
  assert.deepEqual(new Game(level,{pieces:bad,past:[bad]}).pieces,emptyPieces());
  const game=new Game(level); const blocked={setItem(){throw new Error('quota');}};
  assert.equal(saveGame(blocked,{version:1,levels:{}},game),false);
});
test('all valid complete arrangements win, including a different exact cover',()=>{
  assert(isComplete(level,complete));
  const second=solveComplete(level,{skipSolutions:1});
  assert.equal(second.status,'solved'); assert.notDeepEqual(second.placements,solved.placements);
  independentCheck(12,2,3,second.placements.map(p=>({id:p.id,cells:absoluteCells(p.id,p)})));
  assert(isComplete(level,solutionPieces(second.placements)));
});
test('full answers are available in all game states and never change progress or history',()=>{
  const game=new Game(level);
  const verifyAnswer=()=>{
    const before=game.snapshot(); const answer=solveComplete(game.level);
    assert.equal(answer.status,'solved'); assert(isComplete(game.level,solutionPieces(answer.placements)));
    assert.deepEqual(game.snapshot(),before);
  };
  verifyAnswer(); // Empty, including physical-only use.
  game.place(solved.placements[0].id,solved.placements[0]); verifyAnswer();
  game.restart(); game.place('H',{orientation:0,x:0,y:0});
  assert.equal(solveContinuation(level,game.pieces).status,'unsatisfiable');
  verifyAnswer(); // Legal placement traps a single cell, but the date still has answers.
  game.restart(); verifyAnswer();
  game.commit(complete); assert(game.complete); verifyAnswer();
});
test('continuation preserves fixed pieces and timeout is never reported as no solution',()=>{
  const pieces=emptyPieces(); pieces.A=complete.A;
  const continued=solveContinuation(level,pieces);
  assert.equal(continued.status,'solved');
  assert.deepEqual(solutionPieces(continued.placements).A,complete.A);
  assert.equal(solveComplete(level,{maxNodes:0}).status,'incomplete');
});
test('drag and tap anchors stay on their cells at different sizes and after every transform',()=>{
  for(const width of [258,328,480,712]) {
    const rect={left:17,top:41,width,height:width*812/712};rect.right=rect.left+rect.width;rect.bottom=rect.top+rect.height;
    for(let x=0;x<7;x++) for(let y=0;y<8;y++) {
      const pointer=pointerToGrid(rect,rect.left+(6+x*100+50)*width/712,rect.top+(6+y*100+50)*width/712);
      assert.equal(pointer.x,x);assert.equal(pointer.y,y);assert(pointer.inside);
      for(const piece of PIECES) for(let orientation=0;orientation<ORIENTATIONS[piece.id].length;orientation++) {
        for(const anchor of ORIENTATIONS[piece.id][orientation]) {
          const p=anchoredPlacement(orientation,anchor,pointer.x,pointer.y);
          assert.equal(p.x+anchor[0],x);assert.equal(p.y+anchor[1],y);
        }
      }
    }
    assert.equal(pointerToGrid(rect,rect.left-1,rect.top).inside,false);
  }
});
test('edge scrolling is bounded and only engages near the viewport edges',()=>{
  assert.equal(dragScrollSpeed(400,844),0);
  assert.equal(dragScrollSpeed(0,844),-18);
  assert.equal(dragScrollSpeed(844,844),18);
  assert(dragScrollSpeed(60,844)<0);assert(dragScrollSpeed(800,844)>0);
});
