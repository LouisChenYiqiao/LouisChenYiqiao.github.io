import { PIECES, MONTHS } from './data.js';
import { ORIENTATIONS, transformedOrientation } from './geometry.js';
import { parseDate, localDateString, daysInMonth, emptyPieces, isComplete, solutionPieces } from './rules.js';
import { initialSelection, puzzleSelection, calendarSelection, selectionQuery } from './date-selection.js?v=20261202.3';
import { Game, loadArchive, saveGame } from './state.js';
import { createTray, renderBoard, shapeGroup, svgElement, answerCanvas } from './render.js?v=20261202.4';
import { pointerToGrid, anchoredPlacement, dragScrollSpeed, placementPreview, transformPreview, keyboardPreview, movePreview } from './interaction.js?v=20261202.4';
import { shortcutForEvent } from './keyboard.js?v=20261202.4';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['month','day','date','calendar-form','weekday','today','reveal','targets','date-error','board','progress','success','undo','redo','restart','save-status','tray','pieces','selected-title','selected-location','left','right','flip','return','place','cancel','placement-help','status','answer-viewed','answer-dialog','answer-date','answer-status','answer-result','answer-board','close-answer','retry-answer','full-mode','step-mode','step-controls','previous-step','next-step','step-label','answer-legend','save-image','image-download','restart-dialog','keep-playing','confirm-restart','drag-ghost','mobile-dock','dock-title','dock-status','dock-left','dock-right','dock-flip','dock-return','dock-place','dock-cancel'].map(id=>[id,$(id)]));
let storage;
try { storage=window.localStorage; } catch { storage={getItem:()=>null,setItem:()=>{throw new Error('Unavailable');}}; }
const archive=loadArchive(storage);
const params=new URLSearchParams(location.search);
ui.date.value=parseDate(params.get('date')||'')?params.get('date'):localDateString();
ui.month.replaceChildren(...MONTHS.map((month,index)=>new Option(month,String(index+1))));
const initialLevel=initialSelection(params);
let game=new Game(initialLevel,archive.levels[initialLevel.key]);
let selected=null, pending=null, drag=null, suppressClickUntil=0, saveOK=true;
let dragFrame=null;
let worker=null, requestId=0, answer=null, answerMode='full', step=0, imageUrl=null;

function announce(message,kind='') {
  ui.status.textContent=message;ui.status.className=`status ${kind?`${kind}-status`:''}`;
  ui['dock-status'].textContent=message;
}
function persist() {
  saveOK=saveGame(storage,archive,game);
  ui['save-status'].textContent=saveOK?'Saved in this browser.':'Storage is unavailable or full. Keep this tab open to retain progress.';
}
function currentPlacement(id) {
  return pending?.id===id?pending:game.pieces[id];
}
function previewFor(id,x,y,orientation=currentPlacement(id).orientation) {
  return placementPreview(game.level,game.pieces,id,{orientation,x,y});
}
function tapPreview(x,y) {
  if(!selected) {announce('Choose a piece first.');return;}
  const orientation=currentPlacement(selected).orientation;
  const placement=anchoredPlacement(orientation,ORIENTATIONS[selected][orientation][0],x,y);
  pending=previewFor(selected,placement.x,placement.y,orientation);
  render();
  announce(pending.valid?'Fits. Apply to keep it.':'Blocked. Move or rotate the preview.',pending.valid?'good':'error');
}
function selectPiece(id) {
  if(Date.now()<suppressClickUntil||drag) return;
  selected=id;pending=null;render();
  announce(game.pieces[id].x===null?`Piece ${id}. Drag or tap to place.`:`Piece ${id}. Move, rotate or flip.`);
}
const updateTray=createTray(ui.pieces,selectPiece);

function render() {
  renderBoard(ui.board,{level:game.level,pieces:game.pieces,selected,preview:pending,dragging:drag?.moved?drag.id:pending?.id,interactive:true});
  updateTray(game.pieces,selected,pending);
  const placed=PIECES.filter(p=>game.pieces[p.id].x!==null).length;
  ui.progress.textContent=`${placed} / 10 pieces`;
  ui.success.hidden=!game.complete;
  ui.undo.disabled=!game.past.length;ui.redo.disabled=!game.future.length;
  ui['answer-viewed'].hidden=!game.viewedAnswer;
  ui['selected-title'].textContent=selected?`Piece ${selected}`:'Pick a piece';
  const editing=selected&&game.pieces[selected].x!==null;
  ui['selected-location'].textContent=selected?(editing?'Editing on board':'In tray'):'';
  for(const id of ['left','right','flip']) {ui[id].disabled=!selected;ui[`dock-${id}`].disabled=!selected;}
  ui.return.disabled=!selected||game.pieces[selected].x===null;ui['dock-return'].disabled=ui.return.disabled;
  const hasChange=pending&&['orientation','x','y'].some(key=>pending[key]!==game.pieces[pending.id][key]);
  ui.place.disabled=!pending?.valid||!hasChange;ui['dock-place'].disabled=ui.place.disabled;
  ui.place.textContent=editing?'Apply changes':'Confirm placement';ui['dock-place'].textContent=editing?'Apply':'Place';
  ui.cancel.disabled=!selected;ui['dock-cancel'].disabled=!selected;
  ui['placement-help'].textContent=selected?'Move the lettered square. Apply when it fits.':'Select any piece in the tray or on the board.';
  ui['mobile-dock'].hidden=!selected;ui['dock-title'].textContent=selected?`Piece ${selected}`:'';
  document.body.classList.toggle('has-selection',Boolean(selected));
}
function renderDate() {
  ui.month.value=String(game.level.month);
  ui.day.replaceChildren(...Array.from({length:daysInMonth(2000,game.level.month)},(_,i)=>new Option(String(i+1),String(i+1))));
  ui.day.value=String(game.level.day);ui.weekday.value=String(game.level.weekday);
  ui.targets.replaceChildren(...game.level.labels.map(text=>{
    const span=document.createElement('span');span.className='target-chip';span.textContent=text;return span;
  }));
}
function clearImage() {
  if(imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl=null;ui['image-download'].hidden=true;ui['image-download'].removeAttribute('href');
}
function switchDate(level) {
  cancelDrag();persist();
  const changed=level.key!==game.level.key;
  if(changed) {
    game=new Game(level,archive.levels[level.key]);selected=null;pending=null;answer=null;
    requestId++;worker?.terminate();worker=null;clearImage();
  }
  history.replaceState(null,'',`${location.pathname}?${selectionQuery(level)}`);
  renderDate();render();persist();announce('Your puzzle is ready.');
  if(ui['answer-dialog'].open) requestAnswer();
}
for(const id of ['month','day','weekday']) ui[id].addEventListener('change',()=>switchDate(puzzleSelection(Number(ui.month.value),Number(ui.day.value),Number(ui.weekday.value))));
ui['calendar-form'].addEventListener('submit',event=>{
  event.preventDefault();
  const level=calendarSelection(ui.date.value.trim());
  ui['date-error'].hidden=Boolean(level);ui.date.setAttribute('aria-invalid',String(!level));
  if(level) switchDate(level);
});
ui.date.addEventListener('input',()=>{ui['date-error'].hidden=true;ui.date.removeAttribute('aria-invalid');});
ui.today.addEventListener('click',()=>{
  ui.date.value=localDateString();ui['date-error'].hidden=true;ui.date.removeAttribute('aria-invalid');
  switchDate(calendarSelection(ui.date.value));
});

function afterMove(message,keepSelection=false) {
  if(!keepSelection) selected=null;
  pending=null;render();persist();announce(game.complete?'A perfect fit!':message,'good');
}
function transform(operation) {
  if(!selected||drag) return;
  const placement=currentPlacement(selected),before=placement.orientation;
  if(transformedOrientation(selected,before,operation)===before) {
    announce('Same shape in this orientation.');return;
  }
  if(placement.x===null) {
    game.transform(selected,operation);render();persist();
    announce(`Piece ${selected} ${operation==='flip'?'flipped':'rotated'}.`);
    return;
  }
  pending=transformPreview(game.level,game.pieces,selected,placement,operation);
  render();
  announce(pending.valid?'Fits. Apply to keep it.':'Blocked. Move or rotate the preview.',pending.valid?'good':'error');
}
function confirmPlacement(keepSelection=false) {
  if(!pending?.valid||!selected) return;
  const {orientation,x,y}=pending;
  if(game.place(selected,{orientation,x,y})) afterMove(`Piece ${selected} placed.`,keepSelection);
  else {pending=null;render();announce('The piece is already in that position.');}
}
function returnPiece() {
  if(selected&&game.retrieve(selected)) afterMove(`Piece ${selected} returned to the tray.`);
}
function cancelSelection() {
  cancelDrag();pending=null;selected=null;render();announce('Selection cleared.');
}
for(const prefix of ['', 'dock-']) {
  ui[`${prefix}left`].addEventListener('click',()=>transform('left'));
  ui[`${prefix}right`].addEventListener('click',()=>transform('right'));
  ui[`${prefix}flip`].addEventListener('click',()=>transform('flip'));
  ui[`${prefix}return`].addEventListener('click',returnPiece);
  ui[`${prefix}place`].addEventListener('click',()=>confirmPlacement());
  ui[`${prefix}cancel`].addEventListener('click',cancelSelection);
}
ui.undo.addEventListener('click',()=>{cancelDrag();if(game.undo()) afterMove('Last change undone.');});
ui.redo.addEventListener('click',()=>{cancelDrag();if(game.redo()) afterMove('Change restored.');});
ui.restart.addEventListener('click',()=>{
  if(JSON.stringify(game.pieces)===JSON.stringify(emptyPieces())) {announce('The board is already clear.');return;}
  ui['restart-dialog'].showModal();ui['keep-playing'].focus();
});
ui['keep-playing'].addEventListener('click',()=>ui['restart-dialog'].close());
ui['confirm-restart'].addEventListener('click',()=>{
  cancelDrag();game.restart();selected=null;ui['restart-dialog'].close();afterMove('A fresh board. Your previous layout is available with Undo.');
});
function boardTap(event) {
  if(Date.now()<suppressClickUntil) return;
  const piece=event.target.closest('[data-piece]');
  if(piece) {
    if(selected===piece.dataset.piece&&event.detail) {
      const point=boardPoint(event.clientX,event.clientY);tapPreview(point.x,point.y);
    } else selectPiece(piece.dataset.piece);
    return;
  }
  const cell=event.target.closest('[data-cell]');
  if(cell) tapPreview(...cell.dataset.cell.split(',').map(Number));
}
ui.board.addEventListener('click',boardTap);
ui.board.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key===' ') {event.preventDefault();boardTap(event);}
});

// Pointer positions are converted into integer board coordinates once. No game
// state is inferred from a piece's rendered position or temporary drag image.
function boardPoint(clientX,clientY) {
  return pointerToGrid(ui.board.getBoundingClientRect(),clientX,clientY);
}
function inRect(x,y,rect) {return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;}
const capture=$('play');
function beginDrag(event) {
  const target=event.target.closest('[data-piece]');
  if(!target||!event.isPrimary||event.button!==0||drag) return;
  const id=target.dataset.piece;
  const showsPreview=target.dataset.preview||(ui.pieces.contains(target)&&pending?.id===id);
  const p=showsPreview?pending:game.pieces[id],cells=ORIENTATIONS[id][p.orientation];
  let anchor=cells[0];
  if(ui.board.contains(target)) {
    const point=boardPoint(event.clientX,event.clientY);
    const relative=[point.x-p.x,point.y-p.y];
    if(cells.some(c=>c[0]===relative[0]&&c[1]===relative[1])) anchor=relative;
  } else {
    const svg=target.querySelector('svg'),rect=svg.getBoundingClientRect();
    const width=Math.max(...cells.map(c=>c[0]))+1,height=Math.max(...cells.map(c=>c[1]))+1;
    const scale=Math.min(rect.width,rect.height)/450;
    const svgX=(event.clientX-rect.left-(rect.width-450*scale)/2)/scale-25;
    const svgY=(event.clientY-rect.top-(rect.height-450*scale)/2)/scale-25;
    const relative=[Math.floor(svgX/100-(4-width)/2),Math.floor(svgY/100-(4-height)/2)];
    if(cells.some(c=>c[0]===relative[0]&&c[1]===relative[1])) anchor=relative;
  }
  drag={id,orientation:p.orientation,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,anchor,moved:false,onBoard:ui.board.contains(target),previousSelected:selected,previousPending:pending};
  capture.setPointerCapture(event.pointerId);
}
function moveDrag(event) {
  if(!drag||event.pointerId!==drag.pointerId) return;
  if(!drag.moved&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<7) return;
  event.preventDefault();
  drag.clientX=event.clientX;drag.clientY=event.clientY;
  if(!drag.moved) {
    drag.moved=true;selected=drag.id;document.body.classList.add('dragging');
    dragFrame=requestAnimationFrame(scrollWhileDragging);
  }
  drawDrag(event.clientX,event.clientY);
}
function scrollWhileDragging() {
  if(!drag?.moved) return;
  const speed=dragScrollSpeed(drag.clientY,window.innerHeight), before=window.scrollY;
  if(speed) window.scrollBy(0,speed);
  if(before!==window.scrollY) drawDrag(drag.clientX,drag.clientY);
  dragFrame=requestAnimationFrame(scrollWhileDragging);
}
function drawDrag(clientX,clientY) {
  const point=boardPoint(clientX,clientY);
  pending=point.inside?previewFor(drag.id,point.x-drag.anchor[0],point.y-drag.anchor[1],drag.orientation):null;
  render();
  if(point.inside) {
    ui['drag-ghost'].hidden=true;
    announce(pending.valid?'Release to place this piece.':'Blocked position. Release to keep the previous position.',pending.valid?'good':'error');
  } else {
    const cells=ORIENTATIONS[drag.id][drag.orientation];
    const w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1;
    const ghost=ui['drag-ghost'];
    ghost.setAttribute('viewBox',`0 0 ${w*100} ${h*100}`);
    ghost.style.width=`${w*point.cellSize}px`;ghost.style.height=`${h*point.cellSize}px`;
    ghost.style.left=`${clientX-(drag.anchor[0]+.5)*point.cellSize}px`;
    ghost.style.top=`${clientY-(drag.anchor[1]+.5)*point.cellSize}px`;
    ghost.replaceChildren(shapeGroup(drag.id,drag.orientation));ghost.hidden=false;
  }
}
function releaseCapture(pointerId) {
  if(dragFrame!==null) cancelAnimationFrame(dragFrame);
  dragFrame=null;
  if(capture.hasPointerCapture(pointerId)) capture.releasePointerCapture(pointerId);
  document.body.classList.remove('dragging');ui['drag-ghost'].hidden=true;
}
function endDrag(event) {
  if(!drag||event.pointerId!==drag.pointerId) return;
  const finished=drag;drag=null;releaseCapture(finished.pointerId);
  if(!finished.moved) {
    if(finished.onBoard&&finished.previousSelected===finished.id) {
      const point=boardPoint(event.clientX,event.clientY);tapPreview(point.x,point.y);
    } else selectPiece(finished.id);
    suppressClickUntil=Date.now()+250;return;
  }
  suppressClickUntil=Date.now()+250;selected=finished.id;
  const point=boardPoint(event.clientX,event.clientY);
  if(inRect(event.clientX,event.clientY,ui.tray.getBoundingClientRect())) {
    game.retrieve(finished.id);afterMove(`Piece ${finished.id} returned to the tray.`);
  } else if(point.inside) {
    const preview=previewFor(finished.id,point.x-finished.anchor[0],point.y-finished.anchor[1],finished.orientation);
    if(preview.valid) {game.place(finished.id,{orientation:preview.orientation,x:preview.x,y:preview.y});afterMove(`Piece ${finished.id} placed.`);}
    else {pending=finished.previousSelected===finished.id?finished.previousPending:null;render();announce('That position does not fit. The previous position is kept.','error');}
  } else {pending=finished.previousSelected===finished.id?finished.previousPending:null;render();announce('Drop cancelled. The previous position is kept.');}
}
function cancelDrag() {
  if(!drag) return;
  const finished=drag;drag=null;releaseCapture(finished.pointerId);selected=finished.previousSelected;pending=finished.previousPending;render();announce('Drag cancelled. Your pieces are unchanged.');
}
capture.addEventListener('pointerdown',beginDrag);
capture.addEventListener('pointermove',moveDrag);
capture.addEventListener('pointerup',endDrag);
capture.addEventListener('pointercancel',cancelDrag);
capture.addEventListener('lostpointercapture',()=>{if(drag) cancelDrag();});
window.addEventListener('blur',cancelDrag);
document.addEventListener('visibilitychange',()=>{if(document.hidden) {cancelDrag();persist();}});
window.addEventListener('pagehide',persist);
window.addEventListener('keydown',event=>{
  const command=shortcutForEvent(event,{
    editing:Boolean(event.target.closest('input,select,textarea,[contenteditable="true"]')),
    modal:ui['answer-dialog'].open||ui['restart-dialog'].open,
    nativeEnter:Boolean(event.target.closest('button,a,summary'))
  });
  if(!command||drag&&command.action!=='cancel') return;
  if(['move','transform','apply','return','cancel'].includes(command.action)&&!selected&&!drag) return;
  event.preventDefault();
  if(command.action==='select') {
    selected=command.id;pending=keyboardPreview(game.level,game.pieces,selected);render();
    capture.focus({preventScroll:true});
    announce(`Piece ${selected}. Arrows move, Enter applies.`);return;
  }
  if(command.action==='move') {
    const placement=currentPlacement(selected);
    pending=movePreview(game.level,game.pieces,selected,placement.x===null?keyboardPreview(game.level,game.pieces,selected):placement,command.dx,command.dy);
    render();announce(pending.valid?'Fits. Enter to apply.':'Blocked. Move or rotate.',pending.valid?'good':'error');return;
  }
  if(command.action==='transform') transform(command.operation);
  if(command.action==='apply') confirmPlacement(true);
  if(command.action==='return') returnPiece();
  if(command.action==='cancel') cancelSelection();
  if(command.action==='undo'&&game.undo()) afterMove('Last change undone.');
  if(command.action==='redo'&&game.redo()) afterMove('Change restored.');
});

function answerFailure(message) {
  ui['answer-status'].textContent=message;ui['retry-answer'].hidden=false;ui['answer-result'].hidden=true;
}
function requestAnswer() {
  answerMode='full';step=0;clearImage();
  ui['answer-date'].textContent=`${game.level.labels[0]} ${game.level.day} / ${game.level.labels[2]}`;
  ui['retry-answer'].hidden=true;ui['answer-result'].hidden=true;
  ui['answer-status'].textContent='Finding a complete solution...';
  if(answer?.key===game.level.key) {showAnswer();return;}
  const current=++requestId;
  try {
    if(!worker) {
      worker=new Worker(new URL('./solver-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(data.requestId!==requestId||data.key&&data.key!==game.level.key) return;
        if(data.status==='solved') {
          const pieces=solutionPieces(data.placements);
          if(!isComplete(game.level,pieces)) {answerFailure('The answer could not be verified. Please try again.');return;}
          answer={key:data.key,pieces};showAnswer();
        } else if(data.status==='incomplete') answerFailure('Calculation is not finished yet. Please try again.');
        else if(data.status==='unsatisfiable') answerFailure('The complete search found no solution for this date.');
        else answerFailure('The solver could not finish. Please try again.');
      };
      worker.onerror=()=>{worker?.terminate();worker=null;answerFailure('The solver could not load. Check your connection and try again.');};
    }
    worker.postMessage({requestId:current,month:game.level.month,day:game.level.day,weekday:game.level.weekday});
  } catch {answerFailure('The solver could not start in this browser. Please try a current browser.');}
}
function showAnswer() {
  ui['answer-result'].hidden=false;ui['answer-status'].textContent='A complete solution. Your game is unchanged.';
  if(ui['answer-dialog'].open) {game.viewedAnswer=true;persist();ui['answer-viewed'].hidden=false;}
  renderAnswer();
}
function renderAnswer() {
  if(!answer||answer.key!==game.level.key) return;
  const full=answerMode==='full';
  const pieces=full?answer.pieces:emptyPieces();
  if(!full) for(let i=0;i<=step;i++) pieces[PIECES[i].id]=answer.pieces[PIECES[i].id];
  renderBoard(ui['answer-board'],{level:game.level,pieces,selected:full?null:PIECES[step].id});
  ui['answer-board'].setAttribute('aria-label',`${full?'Full solution':`Step ${step+1}, piece ${PIECES[step].id}`} for ${game.level.labels.join(', ')}`);
  ui['full-mode'].setAttribute('aria-pressed',String(full));ui['step-mode'].setAttribute('aria-pressed',String(!full));
  ui['step-controls'].hidden=full;ui['step-label'].textContent=`${step+1} of 10 / Piece ${PIECES[step].id}`;
  ui['previous-step'].disabled=step===0;ui['next-step'].disabled=step===9;
  ui['answer-legend'].replaceChildren(...PIECES.map((p,i)=>{
    const b=document.createElement('button');b.type='button';b.className='legend-piece';b.setAttribute('aria-label',`Show through piece ${p.id}`);b.setAttribute('aria-pressed',String(!full&&step===i));
    const svg=svgElement('svg',{viewBox:'0 0 40 40','aria-hidden':'true'});svg.append(svgElement('rect',{x:1,y:1,width:38,height:38,rx:6,fill:p.color}));svg.append(svgElement('text',{x:20,y:21,'text-anchor':'middle','dominant-baseline':'central','font-size':17,'font-weight':700,fill:'#30291f'},p.id));b.append(svg);
    b.addEventListener('click',()=>{answerMode='step';step=i;renderAnswer();});return b;
  }));
}
ui.reveal.addEventListener('click',()=>{cancelDrag();ui['answer-dialog'].showModal();requestAnswer();});
ui['close-answer'].addEventListener('click',()=>ui['answer-dialog'].close());
ui['retry-answer'].addEventListener('click',()=>{worker?.terminate();worker=null;requestAnswer();});
ui['full-mode'].addEventListener('click',()=>{answerMode='full';renderAnswer();});
ui['step-mode'].addEventListener('click',()=>{answerMode='step';step=0;renderAnswer();});
ui['previous-step'].addEventListener('click',()=>{step=Math.max(0,step-1);renderAnswer();});
ui['next-step'].addEventListener('click',()=>{step=Math.min(9,step+1);renderAnswer();});
ui['save-image'].addEventListener('click',()=>{
  if(!answer||answer.key!==game.level.key) return;
  const key=game.level.key;
  answerCanvas(game.level,answer.pieces).toBlob(blob=>{
    if(!blob||game.level.key!==key) return;
    clearImage();imageUrl=URL.createObjectURL(blob);
    const link=ui['image-download'];link.href=imageUrl;link.download=`calendar-puzzle-${key}.png`;link.textContent='Download PNG again';link.hidden=false;link.click();
  },'image/png');
});

renderDate();render();persist();
