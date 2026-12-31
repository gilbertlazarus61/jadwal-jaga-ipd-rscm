import {schedule,positions,norm} from './calendar.mjs';
import {processQueue} from './queue.mjs';
import fs from 'node:fs';
import {applyRequest,publishEdits,recordHistory} from './request.mjs';
const config=JSON.parse(fs.readFileSync('sources.json','utf8'));

// Read the displayed cells, including line breaks within a quoted CSV cell.
function csv(input){
  const rows=[], row=[];
  let field='', quoted=false;
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(c==='"'){
      if(quoted && input[i+1]==='"'){field+='"';i++}
      else quoted=!quoted;
    }else if(!quoted && (c===','||c==='\n')){
      row.push(field.trim());field='';
      if(c==='\n')rows.push(row.splice(0));
    }else if(c!=='\r')field+=c;
  }
  if(quoted)throw Error('CSV tidak lengkap');
  if(row.length||field)rows.push([...row,field.trim()]);
  return rows;
}
async function read(i){
  const {label,url,tab}=config.sources[i], id=url.match(/spreadsheets\/d\/([\w-]+)/)?.[1], gid=url.match(/gid=(\d+)/)?.[1];
  if(!id)throw Error(label+' URL salah');
  const base='https://docs.google.com/spreadsheets/d/'+id;
  const endpoints=[base+'/gviz/tq?tqx=out:csv&headers=0&'+(gid?'gid='+gid:'sheet='+encodeURIComponent(tab))];
  if(gid)endpoints.unshift(base+'/export?format=csv&gid='+gid);
  for(const endpoint of endpoints){
    try{
      const res=await fetch(endpoint,{signal:AbortSignal.timeout(35000)});
      if(!res.ok||res.headers.get('content-type')?.includes('html'))continue;
      const rows=csv(await res.text());
      if(rows.length>0){console.log(label,rows.length);return rows}
    }catch{console.warn(label,'gagal diunduh')}
  }
  throw Error(label+' tidak dapat dibaca secara publik');
}

function contacts(rows){
  const p={};
  for(let [name,tel,cohort,title,nick] of rows.slice(1)){
    if(!name)continue;
    const key=norm(name);
    if(!nick||!title||!cohort||p[key])throw Error('Kontak tidak lengkap atau ganda: '+name);
    const phone=String(tel).replace(/\D/g,'');
    p[key]=[nick,name.replace(/^dr\.\s*/i,''),cohort,title,/^62\d{8,14}$/.test(phone)?phone:''];
  }
  const nums=Object.values(p).map(r=>r[4]);
  for(const r of Object.values(p))if(nums.filter(n=>n===r[4]).length>1)r[4]='';
  return p;
}
const mode=process.argv[2]||'semua';
const data=JSON.parse(fs.readFileSync('data.json','utf8'));
const now=new Date().toISOString();
const before={changes:data.changes,updated:data.updated,rows:{...data.rows}};
let change;
if(mode==='admin'){
  const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  change=applyRequest(event,data,config);
}
if(mode==='semua'||mode==='kontak'){
  const directory=contacts(await read(8));
  if(Object.keys(directory).length<Object.keys(data.p).length*.9)throw Error('Daftar kontak tidak lengkap');
  data.p=directory;
  data.contactsAt=now;
}
if(change&&!change.refresh){
  publishEdits(data,change.items,positions,now);
}else if(mode!=='kontak'){
  const failed=new Set(),messages=[];
  const tables=await Promise.all(Array.from({length:8},async(_,i)=>{
    const source=config.sources[i];
    if(!source?.url)return [];
    try{
      const rows=await read(i);
      if(i===6&&!rows.slice(0,10).some(r=>norm(r[4])==='cow'))throw Error('Kolom E CoW tidak ditemukan');
      if(i===7&&!rows.slice(0,10).some(r=>norm(r[3])==='imet1'&&norm(r[4])==='imet2'))throw Error('Periksa kolom IMET 1 dan 2');
      return rows;
    }catch(err){
      failed.add(i);messages.push(source.label+' · '+err.message);return [];
    }
  }));
  Object.assign(data,schedule(tables,data.p,config.year,data,now,config.period,failed));
  data.warnings.push(...messages);
}
for(const [id,row] of Object.entries(data.rows)){
  const {j,...senior}=row;
  for(const k of [...Object.values(j).flat(),...Object.values(senior)])
    if(k&&!data.p[k])throw Error('Kontak tidak ditemukan '+id+' '+k);
}
const actor=process.env.GITHUB_EVENT_NAME==='workflow_dispatch'
  ? '@'+process.env.GITHUB_ACTOR+(change?.refresh?' · termasuk sinkronisasi Sheet':change?'':' · sinkronisasi Sheet')
  : 'Sinkronisasi Sheet';
recordHistory(data,before,config,change,positions,now,actor);
if(mode==='jadwal'||mode==='semua'){
  const officialChanges=data.changes===before.changes?[]:data.changes;
  const snapshot=structuredClone(data);
  try{
    await processQueue(snapshot,positions,now,process.env.QUEUE_TOKEN);
    if(Object.keys(snapshot.processed||{}).length>Object.keys(data.processed||{}).length){
      snapshot.changes=[...officialChanges,...snapshot.changes];
      Object.assign(data,snapshot);
    }
  }catch(err){console.warn('Antrean pengajuan ditunda',err.message)}
}
console.log(Object.keys(data.rows).length,'shift',Object.keys(data.p).length,'kontak');
if(change?.links)fs.writeFileSync('sources.json',JSON.stringify(config,null,2));
fs.writeFileSync('data.json',JSON.stringify(data));
