// Only a single replacement from the published directory is accepted.
export function replacement(data,r){
  if(!r||typeof r.id!=='string'||!Object.hasOwn(data.rows,r.id))return;
  const {id,slot,old,next}=r,row=data.rows[id];
  const senior=Number.isInteger(slot)&&slot>=0&&slot<15;
  if(!senior&&!(typeof slot==='string'&&/^(7[ABC]|[RB][12]|TG[ABC])$/.test(slot)))return;
  const valid=k=>typeof k==='string'&&Object.hasOwn(data.p,k);
  if(!valid(old)||!valid(next)||old===next||!/^62\d{8,14}$/.test(data.p[next][4]))return;
  const current=senior?[row[slot]]:row.j[slot]||[];
  if(!current.includes(old)||current.includes(next))return;
  const key=id+'/'+(senior?slot:'j/'+slot);
  return {id,slot,old,next,key,senior,people:current.map(k=>k===old?next:k),note:'menggantikan '+data.p[old][0]};
}

export const repo='gilbertlazarus61/jadwal-jaga-ipd-rscm';
export const prefix='[Usulan jaga] ';
export function parseIssue(data,issue){
  if(issue.state!=='open'||issue.pull_request||!issue.title?.startsWith(prefix)||
    !Number.isSafeInteger(issue.number)||data.processed?.[issue.number]||!issue.body||issue.body.length>2000)return;
  try{
    const r=JSON.parse(issue.body);
    if(r.version!==1)return;
    const edit=replacement(data,r);
    if(edit)return {...edit,number:issue.number};
  }catch{}
}
export function setup({data,pos,show,full,times,waUrl,assignment,refresh,pending}){
  const byId=id=>document.getElementById(id);
  const dir=data.p;
  const box=document.createElement('dialog');
  box.className='adminBox';
  document.body.append(box);
  const node=(tag,text,parent=box)=>{
    const el=document.createElement(tag);
    el.textContent=text;
    parent.append(el);
    return el;
  };
  const button=(title,fn,parent)=>{const b=node('button',title,parent);b.type='button';b.onclick=fn;return b};
  function open(title){
    box.replaceChildren();
    button('Tutup',()=>box.close()).className='closeBox';
    node('h2',title);
    box.showModal();
  }
  const names=Object.keys(dir).sort((a,b)=>dir[a][0].localeCompare(dir[b][0],'id'));
  const identity=k=>dir[k]?dir[k][0]+' · '+dir[k][2]+' · '+dir[k][1]:'Belum ada data';
  function edit(row){
    const id=row.closest('article').id.slice(1),r=data.rows[id];
    const raw=row.dataset.edit,senior=/^\d+$/.test(raw);
    const title=full(id)+' · '+times[id.at(-1)]+' · '+(senior?show(pos[+raw]):raw);
    open('Ajukan perubahan');
    node('p',title);
    const section=node('div','');
    let code;
    if(!senior){
      const options=({'Ikutan IGD R':['R1','R2'],'Ikutan IGD B':['B1','B2'],'Ikutan TG':['TGA','TGB','TGC'],'Ikutan Ruang 5':['7A'],'Ikutan Ruang 6':['7C'],'Ikutan Ruang 7/8':['7B']})[raw];
      code=node('select','',section);code.setAttribute('aria-label','Pos ikutan');
      for(const c of options)code.add(new Option(c,c));
      code.value=options.find(c=>r.j[c]?.length)||options[0];
      code.onchange=draw;
    }
    function draw(){
      while(section.nextSibling)section.nextSibling.remove();
      const slot=senior?+raw:code.value,key=id+'/'+(senior?slot:'j/'+slot);
      const old=senior?r[slot]:r.j[slot]||[];
      const current=senior?[old]:old;
      const original=node('label','Petugas saat ini');
      const index=node('select','',original);
      current.forEach((k,i)=>index.add(new Option(identity(k),i)));
      if(index.options.length===1)index.disabled=true;
      const filter=node('input','',node('label','Cari pengganti'));
      filter.placeholder='Panggilan, nama lengkap, atau angkatan';
      const select=node('select','',node('label','Pilih pengganti'));
      const preview=node('p','');
      const update=()=>{
        preview.replaceChildren();
        const k=select.value;
        if(!dir[k])return;
        const wa=node('a','Periksa WhatsApp '+dir[k][0]+' ↗',preview);
        wa.href=waUrl(k,id,assignment(r));wa.target='_blank';wa.rel='noopener noreferrer';
      };
      function populate(){
        const q=filter.value.toLowerCase().trim();
        select.replaceChildren(new Option('Pilih nama…',''));
        for(const k of names){
          if(!dir[k][4]||current.includes(k)||!identity(k).toLowerCase().includes(q))continue;
          select.add(new Option(identity(k),k));
        }
        update();
      }
      select.onchange=update;filter.oninput=populate;index.onchange=populate;populate();
      const state=node('p','Konfirmasikan dengan Create issue di GitHub. Nama akun dan usulan terlihat publik. Setelah admin menyetujui, usulan diterapkan saat sinkronisasi jadwal.');
      const queued=pending.get(key);
      if(queued){
        state.textContent='Pending – '+dir[queued.next][0]+' '+queued.note+'.';
        const issue=node('a','Lihat pengajuan #'+queued.number+' ↗');issue.href='https://github.com/'+repo+'/issues/'+queued.number;issue.target='_blank';issue.rel='noopener noreferrer';
        filter.disabled=select.disabled=true;
        return;
      }
      if(!current[0]){
        state.textContent='Belum ada nama yang dapat digantikan di pos ini.';
        filter.disabled=select.disabled=true;
        return;
      }
      const bar=node('div','');bar.className='adminActions';
      button('Ajukan Perubahan',()=>{
        const req={id,slot,old:current[+index.value],next:select.value};
        if(!replacement(data,req)){state.textContent='Pilih nama pengganti dari daftar.';return}
        send(req,title,state);
      },bar).className='applyEdit';
    }
    draw();
  }
  const list=byId('list');
  list.addEventListener('click',e=>{
    const row=e.target.closest('[data-edit]');
    if(row&&!e.target.closest('a'))edit(row);
  });
  list.addEventListener('keydown',e=>{
    if(e.target.matches('[data-edit]')&&['Enter',' '].includes(e.key)){e.preventDefault();edit(e.target)}
  });
  const banner=document.createElement('div');banner.id='proposals';
  byId('tools').before(banner);

  const tip='Klik nama untuk mengajukan penggantian melalui GitHub.';
  banner.textContent=tip;
  let last='',reading=false,submitted=0;
  function send(req,title,state){
    const heading=prefix+title+' · '+dir[req.next][0]+' menggantikan '+dir[req.old][0];
    const body=JSON.stringify({version:1,...req});
    const link='https://github.com/'+repo+'/issues/new?'+new URLSearchParams({title:heading,body});
    window.open(link,'_blank','noopener,noreferrer');
    submitted=Date.now();
    box.close();
    banner.textContent='Konfirmasikan dengan Create issue di GitHub. Status Pending muncul setelah pengajuan diterima.';
  }
  async function read(){
    if(reading||document.hidden)return;
    reading=true;
    try{
      const response=await fetch('https://api.github.com/repos/'+repo+'/issues?state=open&per_page=100&sort=created&direction=desc',{cache:'no-cache',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const issues=await response.json();
      const next=new Map();
      for(const issue of issues.reverse()){
        const edit=parseIssue(data,issue);
        if(edit&&!next.has(edit.key))next.set(edit.key,edit);
      }
      const fingerprint=JSON.stringify([...next]);
      if(fingerprint!==last){
        if(last||next.size){
          pending.clear();for(const [key,value] of next)pending.set(key,value);
          refresh();
        }
        last=fingerprint;
      }
      banner.textContent=tip+(next.size?' · '+next.size+' pending. Nama resmi tetap berlaku sampai sinkronisasi.':'');
    }catch{banner.textContent=tip+' Status pengajuan belum dapat diperbarui.'}
    finally{reading=false}
  }
  async function check(){
    if(document.hidden)return;
    try{
      const r=await fetch('data.json?status='+Math.floor(Date.now()/60000),{cache:'no-cache'});
      const fresh=await r.json();
      if(fresh.checked!==data.checked||fresh.lastBatch!==data.lastBatch){
        if(!box.open)location.reload();
        return;
      }
    }catch{}
    await read();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  window.addEventListener('focus',()=>{if(submitted){submitted=0;setTimeout(read,1000)}});
  setInterval(check,180000);
  read();
}
