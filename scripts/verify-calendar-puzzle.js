import { writeFileSync } from 'node:fs';
import { makeLevel } from '../games/calendar-puzzle/rules.js';
import { solveComplete } from '../games/calendar-puzzle/solver.js';
import { absoluteCells } from '../games/calendar-puzzle/geometry.js';
import { independentCheck } from '../tests/calendar-independent-check.js';

const start = performance.now();
let checked=0, totalNodes=0;
const slowest=[];
const monthLengths=[31,29,31,30,31,30,31,31,30,31,30,31];
for (let month=1;month<=12;month++) {
  for (let day=1;day<=monthLengths[month-1];day++) for(let weekday=0;weekday<7;weekday++) {
    const result=solveComplete(makeLevel(month,day,weekday));
    if(result.status!=='solved') throw new Error(`${month}-${day}-${weekday}: ${result.status}`);
    independentCheck(month,day,weekday,result.placements.map(p=>({id:p.id,cells:absoluteCells(p.id,p)})));
    checked++; totalNodes+=result.nodes;
    slowest.push({month,day,weekday,nodes:result.nodes,ms:Math.round(result.elapsedMs*100)/100});
    slowest.sort((a,b)=>b.ms-a.ms); slowest.length=Math.min(slowest.length,10);
  }
  console.log(`Verified month ${month}: ${checked}/2562 combinations`);
}
const report={checked,totalNodes,elapsedSeconds:Math.round((performance.now()-start)/10)/100,slowest};
if (process.argv[2]) writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
