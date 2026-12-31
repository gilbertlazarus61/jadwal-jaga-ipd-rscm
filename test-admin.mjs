import {applyRequest as submit,publishEdits,recordHistory} from './request.mjs';
const runner={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_ACTOR_ID:'123',GITHUB_ACTOR:'editor',GITHUB_REF:'refs/heads/main'};
const applyRequest=(e,d,c)=>submit(e,d,c,runner);
const id='2026-12-26P';
const data={rows:{[id]:{0:'a',j:{R1:['b']}}},notes:{},p:{a:['A','','','','628100000001'],b:['B','','','','628100000002']}};
const config={sources:[{},{url:'old'}]};
const senior={id,slot:0,old:'a',person:'b'};
const junior={id,slot:'R1',old:['b'],person:['a']};
function event(items){
  return {repository:{id:1502914953},sender:{type:'User',id:123,login:'editor'},ref:'refs/heads/main',
    inputs:{batch:JSON.stringify({version:2,items,nonce:'00000000-0000-4000-8000-000000000000'})}};
}
function reject(e){
  try{applyRequest(e,data,config)}catch{if(data.admin||data.lastBatch||config.sources[1].url!=='old')throw Error('Partial write');return}
  throw Error('Invalid batch accepted');
}
reject({...event([senior]),sender:{id:1,type:'User',login:'editor'}});
reject({...event([senior]),ref:'other'});
reject({...event([senior]),repository:{id:1}});
for(const env of [{GITHUB_EVENT_NAME:'push'},{GITHUB_ACTOR:'other'}]){
  let denied=false;
  try{submit(event([senior]),structuredClone(data),structuredClone(config),{...runner,...env})}catch{denied=true}
  if(!denied)throw Error('Identity check failed');
}
submit({...event([senior]),sender:{id:321980634,type:'User',login:'gilbertlazarus61'}},structuredClone(data),structuredClone(config),{...runner,GITHUB_ACTOR_ID:'321980634',GITHUB_ACTOR:'gilbertlazarus61'});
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

const before={changes:[],rows:data.rows};
recordHistory(data,before,config,{items:[links,senior]},['COW'],data.updated,'@editor');
recordHistory(data,data,config,null,['COW'],data.updated,'Sync');
if(data.history.length!==1||data.history[0].by!=='@editor'||data.history[0].links.length!==1||data.history[0].changes.length!==2)throw Error('History failed');

const retry=applyRequest(event([senior,junior]),data,config);
if(retry.items.length)throw Error('Duplicate batch');
const stale=event([senior,{...junior,old:['a'],person:['b']}]);
stale.inputs.batch=stale.inputs.batch.replace('00000000-','11111111-');
const mixed=applyRequest(stale,structuredClone(data),structuredClone(config));
if(mixed.items.length!==1||mixed.items[0].slot!=='R1')throw Error('Partial retry');
const copy=structuredClone(data);
copy.rows[id][0]='';
let conflict=false;
try{applyRequest(stale,copy,structuredClone(config))}catch(e){conflict=e.message.includes('Konflik '+id+' CoW')}
if(!conflict||copy.lastBatch!==data.lastBatch)throw Error('Stale batch overwrote newer assignment');

const cleared=structuredClone(config);
applyRequest(event([{links:[[1,'old','']]}]),{...structuredClone(data),lastBatch:null},cleared);
if(cleared.sources[1].url!=='')throw Error('Cannot clear source');

const cfg={sources:[],period:{archiveStart:'2026-11-20'}};
const setPeriod=(old,value)=>applyRequest(event([{links:[],period:{old,value}}]),{},cfg);
const bounds={start:'2027-03-04',end:'2027-05-03'};
if(!setPeriod(null,bounds).refresh||cfg.period.override.end!==bounds.end)throw Error('TOD not saved');
for(const [old,value] of [[null,null],[bounds,{...bounds,start:'2027-02-29'}],[bounds,{...bounds,end:'2027-01-01'}]]){
  let rejected=false;
  try{setPeriod(old,value)}catch{rejected=true}
  if(!rejected)throw Error('Invalid TOD accepted');
}
if(!setPeriod(bounds,null).links||cfg.period.override!==null)throw Error('Auto TOD not restored');
