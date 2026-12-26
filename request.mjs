// Only an issue opened by the repository owner is accepted. Never execute issue text.
export function applyRequest(event,data,config){
  function check(ok,reason){if(!ok)throw Error(reason)}
  const issue=event.issue;
  check(event.action==='opened' && event.repository?.id===1502914953 &&
    event.sender?.id===321980634 && issue?.user?.id===321980634 &&
    issue.title.startsWith('[Jaga IPD] ') && !issue.pull_request,'Akses ditolak');
  const req=JSON.parse(issue.body);
  check(req.version===1,'Format permintaan salah');
  if(req.links){
    check(Array.isArray(req.links)&&req.links.length>=1&&req.links.length<=7,'Jumlah sumber tidak valid');
    for(const [i,old,url] of req.links){
      check([1,2,3,4,5,6,7].includes(i)&&old===config.sources[i].url,'Muat ulang daftar sumber');
      check(typeof url==='string'&&/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{15,100}\/edit\?gid=\d{1,12}$/.test(url),'URL sheet tidak valid');
      config.sources[i].url=url;
    }
    return 'links';
  }
  const {id,slot,person,old,reset}=req;
  check(typeof id==='string'&&Object.hasOwn(data.rows,id),'Tanggal tidak valid');
  const row=data.rows[id], senior=Number.isInteger(slot)&&slot>=0&&slot<15;
  check(senior||(typeof slot==='string'&&/^(7[ABC]|[RB][12]|TG[ABC])$/.test(slot)),'Pos tidak valid');
  const key=id+'/'+(senior?slot:'j/'+slot);
  const current=senior?row[slot]:(row.j[slot]||[]);
  check(JSON.stringify(current)===JSON.stringify(old),'Jadwal sudah berubah, muat ulang');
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
    const note=old?'(ganti '+data.p[old][0]+')':'(penugasan admin)';
    data.admin[key]={person,note};
  }else{
    check(Array.isArray(person)&&person.length<=10&&person.every(valid)&&new Set(person).size===person.length,'Daftar ikutan tidak valid');
    data.admin[key]={people:person};
  }
  return 'schedule';
}
