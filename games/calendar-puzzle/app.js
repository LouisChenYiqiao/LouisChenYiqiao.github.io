import { PIECES, WEEKDAYS } from './data.js';
import { ORIENTATIONS, transformedOrientation } from './geometry.js';
import { parseDate, localDateString, weekdayForDate, makeLevel, canPlace, emptyPieces, isComplete, solutionPieces } from './rules.js';
import { Game, loadArchive, saveGame } from './state.js';
import { createTray, renderBoard, shapeGroup, svgElement, answerCanvas } from './render.js';
import { pointerToGrid, anchoredPlacement, dragScrollSpeed } from './interaction.js';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['date','weekday','today','reveal','targets','weekday-note','date-error','board','progress','success','undo','redo','restart','save-status','tray','pieces','selected-title','selected-location','left','right','flip','return','place','cancel','placement-help','status','answer-viewed','answer-dialog','answer-date','answer-status','answer-result','answer-board','close-answer','retry-answer','full-mode','step-mode','step-controls','previous-step','next-step','step-label','answer-legend','save-image','image-download','restart-dialog','keep-playing','confirm-restart','drag-ghost','mobile-dock','dock-title','dock-status','dock-left','dock-right','dock-flip','dock-return','dock-place','dock-cancel'].map(id=>[id,$(id)]));
let storage;
try { storage=window.localStorage; } catch { storage={getItem:()=>null,setItem:()=>{throw new Error('Unavailable');}}; }
const archive=loadArchive(storage);
const params=new URLSearchParams(location.search);
const initialDate=parseDate(params.get('date')||'')?params.get('date'):localDateString();
const initialWeekday=/^[0-6]$/.test(params.get('weekday')||'')?Number(params.get('weekday')):weekdayForDate(initialDate);
ui.date.value=initialDate;ui.weekday.value=String(initialWeekday);
const initialParts=parseDate(initialDate);
let game=new Game(makeLevel(initialParts.month,initialParts.day,initialWeekday),archive.levels[`${initialParts.month}-${initialParts.day}-${initialWeekday}`]);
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
function previewFor(id,x,y) {
  const placement={orientation:game.pieces[id].orientation,x,y};
  return {id,...placement,valid:canPlace(game.level,game.pieces,id,placement)};
}
function tapPreview(x,y) {
  if(!selected) {announce('Choose a piece first.');return;}
  const [ax,ay]=ORIENTATIONS[selected][game.pieces[selected].orientation][0];
  const placement=anchoredPlacement(game.pieces[selected].orientation,[ax,ay],x,y);
  pending={anchorX:x,anchorY:y,...previewFor(selected,placement.x,placement.y)};
  render();
  announce(pending.valid?'That fits. Confirm to place it.':'That position is blocked. Try another square.',pending.valid?'good':'error');
}
function selectPiece(id) {
  if(Date.now()<suppressClickUntil||drag) return;
  selected=id;pending=null;render();
  announce(`Piece ${id} selected. Tap a board square or drag it into place.`);
}
const updateTray=createTray(ui.pieces,selectPiece);

function render() {
  renderBoard(ui.board,{level:game.level,pieces:game.pieces,selected,preview:pending,dragging:drag?.moved?drag.id:null,interactive:true});
  updateTray(game.pieces,selected);
  const placed=PIECES.filter(p=>game.pieces[p.id].x!==null).length;
  ui.progress.textContent=`${placed} / 10 pieces`;
  ui.success.hidden=!game.complete;
  ui.undo.disabled=!game.past.length;ui.redo.disabled=!game.future.length;
  ui['answer-viewed'].hidden=!game.viewedAnswer;
  ui['selected-title'].textContent=selected?`Piece ${selected}`:'Pick a piece';
  ui['selected-location'].textContent=selected?(game.pieces[selected].x===null?'In tray':'On board'):'';
  for(const id of ['left','right','flip']) {ui[id].disabled=!selected;ui[`dock-${id}`].disabled=!selected;}
  ui.return.disabled=!selected||game.pieces[selected].x===null;ui['dock-return'].disabled=ui.return.disabled;
  ui.place.disabled=!pending?.valid;ui['dock-place'].disabled=ui.place.disabled;
  ui.cancel.disabled=!selected;ui['dock-cancel'].disabled=!selected;
  ui['placement-help'].textContent=selected?`Tap a square to position the lettered ${selected} square there. Then confirm, or drag the piece directly.`:'Tap a piece, then tap a board square. Its lettered square will go there.';
  ui['mobile-dock'].hidden=!selected;ui['dock-title'].textContent=selected?`Piece ${selected}`:'';
  document.body.classList.toggle('has-selection',Boolean(selected));
}
function renderDate() {
  ui.targets.replaceChildren(...game.level.labels.map(text=>{
    const span=document.createElement('span');span.className='target-chip';span.textContent=text;return span;
  }));
  const automatic=weekdayForDate(ui.date.value);
  ui['weekday-note'].textContent=automatic===game.level.weekday?'Weekday follows the date. You can change it.':`Manual weekday. This date normally falls on ${WEEKDAYS[automatic]}.`;
}
function clearImage() {
  if(imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl=null;ui['image-download'].hidden=true;ui['image-download'].removeAttribute('href');
}
function switchDate(resetWeekday=false) {
  const parts=parseDate(ui.date.value);
  ui['date-error'].hidden=Boolean(parts);ui.reveal.disabled=!parts;
  if(!parts) return;
  if(resetWeekday) ui.weekday.value=String(weekdayForDate(ui.date.value));
  cancelDrag();persist();
  const level=makeLevel(parts.month,parts.day,Number(ui.weekday.value));
  const changed=level.key!==game.level.key;
  if(changed) {
    game=new Game(level,archive.levels[level.key]);selected=null;pending=null;answer=null;
    requestId++;worker?.terminate();worker=null;clearImage();
  }
  const query=new URLSearchParams({date:ui.date.value,weekday:ui.weekday.value});
  history.replaceState(null,'',`${location.pathname}?${query}`);
  renderDate();render();persist();announce('Your puzzle is ready.');
  if(ui['answer-dialog'].open) requestAnswer();
}
ui.date.addEventListener('change',()=>switchDate(true));
ui.date.addEventListener('input',()=>{ui.reveal.disabled=!parseDate(ui.date.value);ui['date-error'].hidden=!ui.reveal.disabled;});
ui.weekday.addEventListener('change',()=>switchDate());
ui.today.addEventListener('click',()=>{ui.date.value=localDateString();switchDate(true);});

function afterMove(message) {
  pending=null;render();persist();announce(game.complete?'A perfect fit! Every piece is in place.':message,'good');
}
function transform(operation) {
  if(!selected||drag) return;
  const anchor=pending?{x:pending.anchorX,y:pending.anchorY}:null;
  const before=game.pieces[selected].orientation;
  if(transformedOrientation(selected,before,operation)===before) {
    announce(`Piece ${selected} has the same shape after that transformation.`);return;
  }
  const changed=game.transform(selected,operation);
  if(changed) {
    render();persist();
    if(anchor) tapPreview(anchor.x,anchor.y);else announce(`Piece ${selected} ${operation==='flip'?'flipped':'rotated'}.`);
  } else if(game.pieces[selected].orientation===before) announce('That transformation does not fit. The piece has stayed in its previous position.','error');
}
function confirmPlacement() {
  if(!pending?.valid||!selected) return;
  const {orientation,x,y}=pending;
  if(game.place(selected,{orientation,x,y})) afterMove(`Piece ${selected} placed.`);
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
  ui[`${prefix}place`].addEventListener('click',confirmPlacement);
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
  if(piece) {selectPiece(piece.dataset.piece);return;}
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
  const id=target.dataset.piece,p=game.pieces[id],cells=ORIENTATIONS[id][p.orientation];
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
  drag={id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,anchor,moved:false};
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
  pending=point.inside?previewFor(drag.id,point.x-drag.anchor[0],point.y-drag.anchor[1]):null;
  render();
  if(point.inside) {
    ui['drag-ghost'].hidden=true;
    announce(pending.valid?'Release to place this piece.':'Blocked position. Release to keep the previous position.',pending.valid?'good':'error');
  } else {
    const p=game.pieces[drag.id],cells=ORIENTATIONS[drag.id][p.orientation];
    const w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1;
    const ghost=ui['drag-ghost'];
    ghost.setAttribute('viewBox',`0 0 ${w*100} ${h*100}`);
    ghost.style.width=`${w*point.cellSize}px`;ghost.style.height=`${h*point.cellSize}px`;
    ghost.style.left=`${clientX-(drag.anchor[0]+.5)*point.cellSize}px`;
    ghost.style.top=`${clientY-(drag.anchor[1]+.5)*point.cellSize}px`;
    ghost.replaceChildren(shapeGroup(drag.id,p.orientation));ghost.hidden=false;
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
  if(!finished.moved) {selectPiece(finished.id);suppressClickUntil=Date.now()+100;return;}
  suppressClickUntil=Date.now()+250;selected=finished.id;
  const point=boardPoint(event.clientX,event.clientY);
  if(inRect(event.clientX,event.clientY,ui.tray.getBoundingClientRect())) {
    game.retrieve(finished.id);afterMove(`Piece ${finished.id} returned to the tray.`);
  } else if(point.inside) {
    const preview=previewFor(finished.id,point.x-finished.anchor[0],point.y-finished.anchor[1]);
    if(preview.valid) {game.place(finished.id,{orientation:preview.orientation,x:preview.x,y:preview.y});afterMove(`Piece ${finished.id} placed.`);}
    else {pending=null;render();announce('That position does not fit. The previous position is kept.','error');}
  } else {pending=null;render();announce('Drop cancelled. The previous position is kept.');}
}
function cancelDrag() {
  if(!drag) return;
  const id=drag.pointerId;drag=null;releaseCapture(id);pending=null;render();announce('Drag cancelled. Your pieces are unchanged.');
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
  if(ui['answer-dialog'].open||ui['restart-dialog'].open||event.ctrlKey||event.metaKey||event.altKey) return;
  if(event.target.closest('input,select,textarea,[contenteditable="true"]')) return;
  if(event.key==='Escape') {event.preventDefault();cancelSelection();}
  if(!drag&&selected&&event.key.toLowerCase()==='r') {event.preventDefault();transform(event.shiftKey?'left':'right');}
  if(!drag&&selected&&event.key.toLowerCase()==='f') {event.preventDefault();transform('flip');}
});

function answerFailure(message) {
  ui['answer-status'].textContent=message;ui['retry-answer'].hidden=false;ui['answer-result'].hidden=true;
}
function requestAnswer() {
  if(!parseDate(ui.date.value)) return;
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
