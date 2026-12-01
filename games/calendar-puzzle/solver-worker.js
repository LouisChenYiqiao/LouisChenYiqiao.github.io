import { makeLevel } from './rules.js';
import { solveComplete } from './solver.js';

const cache = new Map();
self.onmessage = ({data}) => {
  const {requestId,month,day,weekday} = data;
  try {
    const level = makeLevel(month,day,weekday);
    const result = cache.get(level.key) || solveComplete(level,{budgetMs:20000});
    if (result.status === 'solved') cache.set(level.key,result);
    self.postMessage({requestId,key:level.key,...result});
  } catch {
    self.postMessage({requestId,status:'error'});
  }
};
