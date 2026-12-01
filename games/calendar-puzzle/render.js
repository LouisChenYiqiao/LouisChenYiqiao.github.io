import { BOARD_CELLS, PIECES } from './data.js';
import { ORIENTATIONS, outline } from './geometry.js';
const NS='http://www.w3.org/2000/svg';
export function svgElement(tag,attributes={},text) {
  const element=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
  if(text!==undefined) element.textContent=text;
  return element;
}
export function shapeGroup(id,orientation,{x=0,y=0,interactive=false,selected=false,lifted=false}={}) {
  const piece=PIECES.find(p=>p.id===id), cells=ORIENTATIONS[id][orientation];
  const [ax,ay]=cells[0];
  const group=svgElement('g',{transform:`translate(${x*100} ${y*100})`,class:`${interactive?'board-piece ':''}${selected?'selected ':''}${lifted?'is-lifted':''}`});
  if(interactive) {
    group.dataset.piece=id;
    group.setAttribute('role','button'); group.setAttribute('tabindex','0');
    group.setAttribute('aria-label',`Piece ${id}, ${piece.name}, on board. Select to move or transform.`);
    group.setAttribute('aria-pressed',String(selected));
  }
  group.append(svgElement('path',{d:outline(cells),fill:piece.color,class:'piece-shape'}));
  group.append(svgElement('circle',{cx:ax*100+50,cy:ay*100+50,r:22,class:'anchor-disc'}));
  group.append(svgElement('text',{x:ax*100+50,y:ay*100+51,class:'piece-letter'},id));
  return group;
}
export function renderBoard(svg,{level,pieces,selected=null,preview=null,dragging=null,interactive=false}) {
  const fragment=document.createDocumentFragment();
  for(const {x,y,label} of BOARD_CELLS) {
    const target=level.targetSet.has(`${x},${y}`);
    const g=svgElement('g');
    if(interactive) {
      g.dataset.cell=`${x},${y}`;g.setAttribute('role','button');g.setAttribute('tabindex','0');
      g.setAttribute('aria-label',`${label}${target?', must stay open':''}, column ${x+1}, row ${y+1}`);
    }
    g.append(svgElement('rect',{x:x*100+3,y:y*100+3,width:94,height:94,rx:9,class:`board-cell${target?' target':''}`}));
    g.append(svgElement('text',{x:x*100+50,y:y*100+50,class:`cell-label${target?' target-label':''}`},label));
    fragment.append(g);
  }
  for(const piece of PIECES) {
    const p=pieces[piece.id];
    if(p?.x!==null&&p?.x!==undefined) fragment.append(shapeGroup(piece.id,p.orientation,{...p,interactive,selected:piece.id===selected,lifted:piece.id===dragging}));
  }
  if(preview) {
    const g=shapeGroup(preview.id,preview.orientation,preview);
    g.setAttribute('class',`preview ${preview.valid?'valid':'invalid'}${interactive?' board-piece':''}`);
    if(interactive) {
      g.dataset.piece=preview.id;g.dataset.preview='true';
      g.setAttribute('role','button');g.setAttribute('tabindex','0');
      g.setAttribute('aria-label',`Preview for piece ${preview.id}, ${preview.valid?'valid':'blocked'}. Drag to reposition or use Apply changes.`);
    }
    fragment.append(g);
  }
  svg.replaceChildren(fragment);
}
export function createTray(container,onSelect) {
  const buttons=new Map();
  for(const [index,piece] of PIECES.entries()) {
    const button=document.createElement('button');
    button.className='piece-tile';button.type='button';button.dataset.piece=piece.id;
    button.setAttribute('aria-keyshortcuts',String((index+1)%10));
    const svg=svgElement('svg',{viewBox:'-25 -25 450 450','aria-hidden':'true'});
    const label=document.createElement('span');label.className='tile-label';
    const shortcut=document.createElement('kbd');shortcut.className='piece-key';shortcut.textContent=String((index+1)%10);shortcut.setAttribute('aria-hidden','true');
    button.append(svg,label,shortcut);button.addEventListener('click',()=>onSelect(piece.id));
    container.append(button);buttons.set(piece.id,{button,svg,label});
  }
  return (pieces,selected,preview=null)=>{
    for(const piece of PIECES) {
      const {button,svg,label}=buttons.get(piece.id);const p=pieces[piece.id];
      button.setAttribute('aria-pressed',String(selected===piece.id));
      button.setAttribute('aria-label',`Piece ${piece.id}, ${piece.name}, ${p.x===null?'in tray':'on board'}`);
      button.classList.toggle('placed',p.x!==null);label.textContent=p.x===null?piece.id:'Placed';
      const orientation=preview?.id===piece.id?preview.orientation:p.orientation;
      const cells=ORIENTATIONS[piece.id][orientation];
      const width=Math.max(...cells.map(c=>c[0]))+1,height=Math.max(...cells.map(c=>c[1]))+1;
      svg.replaceChildren(shapeGroup(piece.id,orientation,{x:(4-width)/2,y:(4-height)/2}));
    }
  };
}

export function answerCanvas(level,pieces) {
  const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=1440;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,1100,1440);
  ctx.fillStyle='#a66b21';ctx.font='600 22px Arial';ctx.fillText('LOUISQIAO / CALENDAR PUZZLE',100,90);
  ctx.fillStyle='#30291f';ctx.font='bold 44px Arial';ctx.fillText(`${level.labels[0]} ${level.day} / ${level.labels[2]}`,100,160);
  ctx.fillStyle='#746c60';ctx.font='24px Arial';ctx.fillText('Leave the three highlighted squares open.',100,208);
  ctx.save();ctx.translate(130,260);ctx.scale(1.2,1.2);
  for(const {x,y,label} of BOARD_CELLS) {
    const target=level.targetSet.has(`${x},${y}`);
    ctx.fillStyle=target?'#fff4d5':'#f1ece0';ctx.strokeStyle=target?'#a57936':'#e5dccb';ctx.lineWidth=target?2:1;
    ctx.beginPath();ctx.roundRect(x*100+3,y*100+3,94,94,8);ctx.fill();ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=target?'bold 25px Arial':'24px Arial';ctx.fillStyle=target?'#795022':'#8e8271';ctx.fillText(label,x*100+50,y*100+50);
  }
  for(const p of PIECES) {
    const placement=pieces[p.id],cells=ORIENTATIONS[p.id][placement.orientation];
    ctx.save();ctx.translate(placement.x*100,placement.y*100);
    const path=new Path2D(outline(cells));ctx.fillStyle=p.color;ctx.strokeStyle='#685c49';ctx.lineJoin='round';ctx.lineWidth=3.5;ctx.fill(path);ctx.stroke(path);
    const [x,y]=cells[0];ctx.beginPath();ctx.arc(x*100+50,y*100+50,22,0,Math.PI*2);ctx.fillStyle='#ffffff99';ctx.fill();
    ctx.fillStyle='#332d26';ctx.font='bold 30px Arial';ctx.fillText(p.id,x*100+50,y*100+51);ctx.restore();
  }
  ctx.restore();ctx.textAlign='left';ctx.fillStyle='#746c60';ctx.font='22px Arial';
  ctx.fillText('Ten pieces. One complete solution. Rotations and flips allowed.',100,1300);
  ctx.font='20px Arial';ctx.fillText('louisqiao.com/games/calendar-puzzle/',100,1350);
  return canvas;
}
