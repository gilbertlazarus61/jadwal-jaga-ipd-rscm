import {applyRequest,publishEdits} from './request.mjs';
const id='2026-12-26P';
const data={rows:{[id]:{0:'a',j:{R1:['b']}}},notes:{},p:{a:['A','','','','628100000001'],b:['B','','','','628100000002']}};
const config={sources:[{},{url:'old'}]};
const senior={id,slot:0,old:'a',person:'b'};
const junior={id,slot:'R1',old:['b'],person:['a']};
function event(items){
  return {repository:{id:1502914953},sender:{id:321980634},ref:'refs/heads/main',
    inputs:{batch:JSON.stringify({version:2,items,nonce:'00000000-0000-4000-8000-000000000000'})}};
}
function reject(e){
  try{applyRequest(e,data,config)}catch{if(data.admin||data.lastBatch||config.sources[1].url!=='old')throw Error('Partial write');return}
  throw Error('Invalid batch accepted');
}
reject({...event([senior]),sender:{id:1}});
reject(event([senior,senior]));
reject(event([senior,{...junior,old:[]}]));
reject(event([senior,{...junior,person:['missing']}]));
reject(event([{links:[[1,'old','https://example.com']]}]));
const links={links:[[1,'old','https://docs.google.com/spreadsheets/d/abcdefghijklmnop/edit?gid=123']]};
reject(event([links,{...senior,old:'b'}]));
if(!applyRequest(event([links]),structuredClone(data),structuredClone(config)).refresh)throw Error('Missing source refresh');
const result=applyRequest(event([senior,junior]),data,config);
if(result.refresh)throw Error('Unexpected source refresh');
publishEdits(data,result.items,['COW'],'2026-12-26T12:00:00Z');
if(data.rows[id][0]!=='b'||data.rows[id].j.R1[0]!=='a'||data.changes.length!==2||data.swaps.length!==1||data.admin[id+'/j/R1'].people[0]!=='a')throw Error('Batch failed');
console.log('Admin batch checks passed');
