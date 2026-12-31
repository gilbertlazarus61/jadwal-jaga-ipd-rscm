import {validWindow} from './period.mjs';
// The sender comes from GitHub's event, never from the submitted JSON.
// GitHub requires repository write access to dispatch this workflow.
// Cross-check the runner identity independently of the editable batch.
export function applyRequest(event,data,config,runner=process.env){
  if(event.repository?.id!==1502914953 || runner.GITHUB_EVENT_NAME!=='workflow_dispatch' ||
     event.sender?.type!=='User' || !Number.isSafeInteger(event.sender.id) ||
     String(event.sender.id)!==runner.GITHUB_ACTOR_ID || !event.sender.login ||
     event.sender.login!==runner.GITHUB_ACTOR || runner.GITHUB_REF!=='refs/heads/main' ||
     !['main','refs/heads/main'].includes(event.ref)||!event.inputs?.batch)throw Error('Akses ditolak');
  const {version,items,nonce}=JSON.parse(event.inputs.batch);
  if(version!==2||!Array.isArray(items)||!items.length||items.length>300||
     !/^[a-f0-9-]{36}$/.test(nonce))throw Error('Format draf tidak valid');
  if(data.lastBatch===nonce)return {links:false,refresh:false,items:[]};
  const draft=structuredClone(data), cfg=structuredClone(config);
  const seen=new Set(),pending=[];
  let links=false,refresh=false;
  for(const req of items){
    const key=req.links?'links':req.id+'/'+req.slot;
    if(seen.has(key))throw Error('Pos ganda');
    seen.add(key);
    const type=applyItem(req,draft,cfg);
    if(type==='done')continue;
    pending.push(req);
    if(type==='links')links=true;
    if(type!=='schedule')refresh=true;
  }
  data.admin=draft.admin||{};
  data.lastBatch=nonce;
  config.sources=cfg.sources;
  if(cfg.period)config.period=cfg.period;
  return {links,refresh,items:pending};
}
function applyItem(req,data,config){
  function check(ok,reason){if(!ok)throw Error(reason)}
  if(req.links){
    check(Array.isArray(req.links)&&(req.links.length>=1||req.period)&&req.links.length<=7,'Jumlah sumber tidak valid');
    if(req.period){
      const {old,value}=req.period;
      check(config.period&&JSON.stringify(old)===JSON.stringify(config.period.override??null),'Muat ulang periode TOD');
      check(validWindow(value)&&(!value||value.start>=config.period.archiveStart),'Periode TOD tidak valid');
      config.period.override=value?{start:value.start,end:value.end}:null;
    }
    for(const [i,old,url] of req.links){
      check([1,2,3,4,5,6,7].includes(i)&&old===config.sources[i].url,'Muat ulang daftar sumber');
      check(url===''||typeof url==='string'&&/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{15,100}\/edit\?gid=\d{1,12}$/.test(url),'URL sheet tidak valid');
      config.sources[i].url=url;
    }
    return 'links';
  }
  const {id,slot,person,old,reset}=req;
  check(typeof id==='string'&&Object.hasOwn(data.rows,id),'Tanggal tidak valid');
  const row=data.rows[id], senior=Number.isInteger(slot)&&slot>=0&&slot<17;
  check(senior||(typeof slot==='string'&&/^(7[ABC]|[RB][12]|TG[ABC])$/.test(slot)),'Pos tidak valid');
  const key=id+'/'+(senior?slot:'j/'+slot);
  const current=senior?row[slot]:(row.j[slot]||[]);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!reset&&same(current,person)){
    console.log('Sudah sesuai',id,slot);
    return 'done';
  }
  if(!same(current,old)){
    const describe=v=>(Array.isArray(v)?v:[v]).map(k=>data.p[k]?.[0]||'–').join(', ')||'–';
    const role=senior?['CoW','Ruang 1','Ruang 2','Ruang 3','Ruang 5','Ruang 6','Ruang 7','Ruang 8','IGD 1','IGD 2R','IGD 2B','IGD 3','IGD 4','IGD 7','IGD 8','IMET 1','IMET 2'][slot]:slot;
    throw Error('Konflik '+id+' '+role+' | awal '+describe(old)+' | sekarang '+describe(current)+' | tujuan '+(reset?'sumber':describe(person))+'. Buka Tinjau di admin.');
  }
  data.admin??={};
  if(reset){
    check(Object.hasOwn(data.admin,key),'Tidak ada koreksi untuk dilepas');
    delete data.admin[key];
    return 'reset';
  }
  function valid(k){
    return typeof k==='string'&&Object.hasOwn(data.p,k)&&/^62\d{8,14}$/.test(data.p[k][4]);
  }
  if(senior){
    check(valid(person)&&person!==old,'Pengganti tidak valid');
    const note=old?'(menggantikan '+data.p[old][0]+')':'(penugasan admin)';
    data.admin[key]={person,note};
  }else{
    check(Array.isArray(person)&&person.length<=10&&person.every(valid)&&new Set(person).size===person.length,'Daftar ikutan tidak valid');
    data.admin[key]={people:person};
  }
  return 'schedule';
}

// A roster-only save does not need Sheets. Reconciliation runs on the usual schedule.
export function publishEdits(data,items,positions,now){
  if(!items.length)return;
  const changes=[];
  const name=k=>data.p[k]?.[0]||'–';
  const names=a=>a.map(name).join(', ')||'–';
  for(const {id,slot,old,person} of items){
    const row=data.rows[id];
    if(typeof slot==='number'){
      const key=id+'/'+slot;
      row[slot]=person;
      data.notes[key]=data.admin[key].note;
      changes.push([id,positions[slot],name(old),name(person),data.notes[key]]);
    }else{
      if(person.length)row.j[slot]=person;
      else delete row.j[slot];
      changes.push([id,slot,names(old),names(person),'']);
    }
  }
  const day=new Date(Date.parse(now)+25200000).toISOString().slice(0,10);
  data.swaps=[...(data.day===day?data.swaps:[]),...changes.filter(c=>c[4])];
  Object.assign(data,{day,changes,updated:now});
}


// Keep previous entries on no-op syncs. Only include structured roster and source changes.
export function recordHistory(data,before,config,change,positions,now,actor){
  data.history??=before.changes.length?[{at:before.updated,by:'Arsip sebelumnya',changes:before.changes}]:[];
  const changes=data.changes===before.changes?[]:data.changes;
  const links=[],resets=[];
  for(const item of change?.items||[]){
    if(item.links){
      for(const [i,old,url] of item.links)links.push([config.sources[i].label,old,url]);
    }else if(item.reset){
      resets.push([item.id,Number.isInteger(item.slot)?positions[item.slot]:item.slot]);
    }
  }
  const added=Object.keys(data.rows).filter(id=>!Object.hasOwn(before.rows,id));
  const removed=Object.keys(before.rows).filter(id=>!Object.hasOwn(data.rows,id));
  const period=change?.items?.find(item=>item.links&&item.period)?.period;
  if(period||changes.length||links.length||resets.length||added.length||removed.length){
    data.history.unshift({at:now,by:actor,changes,links,resets,added,removed,...(period?{period}:{})});
  }
}
