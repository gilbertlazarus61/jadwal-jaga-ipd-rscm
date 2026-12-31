import {parseBulk} from './bulk.mjs';
// Drafts are local. GitHub checks repository write access on dispatch.
export function setup({data,sources,pos,show,full,times,waUrl,assignment,refresh,stamp,esc,noteText}){
  const repo='https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm';
  const byId=id=>document.getElementById(id);
  byId('news').insertAdjacentHTML('afterend',`<details id="history"><summary>Riwayat perubahan <span id="historyCount"></span></summary>
<div id="historyList"></div>
<a href="https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm/commits/main/" target="_blank" rel="noopener noreferrer">Arsip GitHub ↗</a></details>`);
  // The admin log always reflects published data, even during local edits.
  function renderHistory(){
    const log=data.history??(data.changes.length?[{at:data.updated,by:'Arsip sebelumnya',changes:data.changes}]:[]);
    byId('historyCount').textContent=log.length?stamp(log[0].at):'';
    const shift=id=>full(id)+' · '+times[id.at(-1)];
    const source=(url,title)=>/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+\//.test(url)
      ?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+title+'</a>':title;
    byId('historyList').innerHTML=log.map(entry=>{
      const items=entry.changes.map(([id,role,a,b,note])=>esc(shift(id)+' · '+show(role)+' — '+a+' → '+b+(note?' '+noteText(note):'')));
      if(entry.period)items.push('Periode TOD · '+esc(rangeText(entry.period.old))+' → '+esc(rangeText(entry.period.value)));
      for(const [name,old,url] of entry.links||[])items.push(esc(name)+' · '+source(old,'Sheet lama')+' → '+(url?source(url,'Sheet baru'):'Tanpa tautan'));
      for(const [id,role] of entry.resets||[])items.push(esc(shift(id)+' · '+show(role)+' kembali ke sumber'));
      for(const id of entry.added||[])items.push(esc('Shift ditambahkan · '+shift(id)));
      for(const id of entry.removed||[])items.push(esc('Shift dihapus · '+shift(id)));
      return '<section><b>'+esc(stamp(entry.at))+'</b><small>'+esc(entry.by)+'</small><ul>'+items.map(s=>'<li>'+s+'</li>').join('')+'</ul></section>';
    }).join('')||'Belum ada perubahan.';
  }
  renderHistory();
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
  const base=structuredClone(data.rows), originalNotes={...data.notes};
  const originalPeriod=data.tod?.override||null;
  function rangeText(v){return v?v.start+' – '+v.end:'Otomatis'}
  const urls=sources.map(s=>s.url),drafts=new Map();
  const storageKey='ipd-admin-batch-v2';
  const panel=node('aside','',document.body);
  panel.className='savePanel';panel.hidden=true;
  const count=node('strong','',panel),status=node('small','',panel);
  status.setAttribute('role','status');
  const buttons=node('div','',panel);
  const undo=button('Urungkan',()=>{drafts.delete([...drafts.keys()].at(-1));paint()},buttons);
  const review=button('Tinjau',()=>reviewDraft(),buttons);
  const save=button('Save changes',()=>prepareSave(),buttons);
  save.className='applyEdit';
  let token='',busy=false,nonce='',conflict=false;
  const workflow=repo+'/actions/workflows/jadwal.yml';
  const api='https://api.github.com/repos/gilbertlazarus61/jadwal-jaga-ipd-rscm/actions';
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const keyOf=r=>r.links?'links':r.id+'/'+r.slot;
  const current=r=>typeof r.slot==='number'?base[r.id]?.[r.slot]:base[r.id]?.j[r.slot]||[];
  const batch=()=>JSON.stringify({version:2,items:[...drafts.values()],nonce});
  // Preserve edits across reloads. Discard only targets already present in main.
  function reconcile(){
    for(const [key,r] of drafts){
      if(r.links){
        r.links=r.links.filter(([i,,url])=>urls[i]!==url);
        if(r.period&&same(r.period.value,originalPeriod))delete r.period;
        if(!r.links.length&&!r.period)drafts.delete(key);
      }else if(base[r.id]&&!r.reset&&same(current(r),r.person))drafts.delete(key);
    }
  }
  async function prepareSave(){
    if(busy)return;
    lock(true);
    status.textContent='Memeriksa jadwal terbaru…';
    try{
      const response=await fetch(api.replace(/actions$/,'contents/data.json?ref=main'),{
        cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'},signal:AbortSignal.timeout(9000)
      });
      if(!response.ok)throw Error();
      const latest=await response.json();
      if(!latest.rows||!latest.p)throw Error();
      const changed=[...drafts.values()].some(r=>!r.links&&(!latest.rows[r.id]||!same(current(r),typeof r.slot==='number'?latest.rows[r.id][r.slot]:latest.rows[r.id].j[r.slot]||[])));
      if(changed){
        // Reload the entire snapshot together so contact and filter indexes remain consistent.
        remember();
        location.replace(location.pathname+'?latest='+Date.now());
        return;
      }
    }catch{ /* The workflow still checks every slot when GitHub is unavailable. */ }
    lock(false);
    status.textContent='Pratinjau lokal';
    if(token)publish();else authorize();
  }
  function remember(){
    try{
      if(drafts.size)sessionStorage.setItem(storageKey,batch());
      else sessionStorage.removeItem(storageKey);
    }catch{status.textContent='Draf hanya tersimpan di halaman ini.'}
  }
  function stage(req,defer=false){
    if(busy)throw Error('Tunggu hingga penyimpanan selesai.');
    if(req.links){
      for(const [i,,url] of req.links)sources[i].url=url;
      req.links=urls.flatMap((u,i)=>u===sources[i].url?[]:[[i,u,sources[i].url]]);
    }else req.old=current(req);
    const key=keyOf(req);
    drafts.delete(key);
    if(req.links?(req.links.length||req.period):req.reset||!same(req.person,req.old))drafts.set(key,req);
    if(!defer)paint();
  }
  function paint(restore=false){
    if(!restore)nonce=crypto.randomUUID();
    conflict=false;
    Object.assign(data.rows,structuredClone(base));
    data.notes={...originalNotes};
    sources.forEach((s,i)=>s.url=urls[i]);
    let total=0;
    for(const r of drafts.values()){
      if(r.links){
        total+=r.links.length+(r.period?1:0);
        if(r.period&&!same(r.period.old,originalPeriod))conflict=true;
        for(const [i,old,url] of r.links){
          if(urls[i]!==old||url!==''&&!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{15,100}\/edit\?gid=\d{1,12}$/.test(url)){conflict=true;continue}
          sources[i].url=url;
        }
        continue;
      }
      total++;
      if(!base[r.id]||!same(r.old,current(r))){conflict=true;continue}
      const row=data.rows[r.id];
      if(r.reset)continue;
      if(typeof r.slot==='number'){
        row[r.slot]=r.person;
        data.notes[keyOf(r)]=r.old?'(menggantikan '+dir[r.old][0]+')':'(penugasan admin)';
      }else if(r.person.length)row.j[r.slot]=r.person;
      else delete row.j[r.slot];
    }
    panel.hidden=!total;
    count.textContent=total+' perubahan belum disimpan';
    status.textContent=conflict?'Pilih Tinjau untuk memeriksa perubahan terbaru.':([...drafts.values()].some(r=>r.reset||r.links)?'Data dari Sheet dimuat saat disimpan.':'Pratinjau lokal');
    save.disabled=conflict;
    remember();refresh();saveError="";alerts();
  }
  const describe=v=>(Array.isArray(v)?v:[v]).map(k=>dir[k]?.[0]||'–').join(', ')||'–';
  function reviewDraft(){
    open('Tinjau perubahan');
    for(const [key,r] of drafts){
      const card=node('div','');card.className='draftItem';
      if(r.links){
        if(r.period)node('p','Periode TOD → '+rangeText(r.period.value),card);
        for(const [i,,url] of r.links)node('p',sources[i].label+' → '+(url||'Tanpa tautan'),card);
      }else{
        node('strong',full(r.id)+' · '+times[r.id.at(-1)]+' · '+(typeof r.slot==='number'?show(pos[r.slot]):r.slot),card);
        node('p',describe(r.old)+' → '+(r.reset?'Kembali ke sumber saat disimpan':describe(r.person)),card);
        if(!base[r.id]||!same(r.old,current(r))){
          node('b','Saat ini · '+(base[r.id]?describe(current(r)):'Shift tidak tersedia'),card);
          if(base[r.id]&&!r.reset&&typeof r.slot==='number'){
            button('Ganti '+describe(current(r))+' dengan '+describe(r.person),()=>{
              r.old=current(r);box.close();paint();
            },card);
          }else node('p','Batalkan draf pos ini lalu pilih ulang dari jadwal terbaru.',card);
        }
      }
      button('Batalkan',()=>{drafts.delete(key);box.close();paint()},card);
    }
    button('Buang seluruh draf',()=>{if(confirm('Buang semua perubahan yang belum disimpan?')){drafts.clear();box.close();paint()}});
  }
  function authorize(){
    open('Simpan seluruh perubahan');
    node('p','Pemilik dan collaborator dapat menerbitkan lewat akun GitHub masing-masing. Nama akun dan perubahan tercatat di riwayat admin dan repositori publik.');
    node('p','Salin draf, buka GitHub Actions, lalu pilih Run workflow pada main. Tempel ke Draf admin dan jalankan. Setelah berhasil, muat ulang jadwal.');
    const error=node('p','');error.setAttribute('role','alert');
    button('Salin draf',async()=>{
      try{await navigator.clipboard.writeText(batch());error.textContent='Draf disalin. Lanjutkan ke GitHub Actions.'}
      catch{const area=node('textarea',batch());area.readOnly=true;area.select()}
    }).className='applyEdit';
    const run=node('a',' Buka GitHub Actions ↗');run.href=workflow;run.target='_blank';run.rel='noopener noreferrer';
    node('hr','');
    node('strong','Simpan langsung khusus pemilik');
    node('p','Gunakan fine-grained token pemilik untuk jadwal-jaga-ipd-rscm saja dengan izin Actions: Read and write. Token dikirim langsung ke GitHub dan hanya diingat sampai halaman dimuat ulang.');
    const link=node('a','Buat token GitHub ↗');link.href='https://github.com/settings/personal-access-tokens/new?name=Jadwal+IPD&target_name=gilbertlazarus61&actions=write';link.target='_blank';link.rel='noopener noreferrer';
    const field=node('input','',node('label','Token GitHub'));
    field.type='password';field.autocomplete='off';field.placeholder='github_pat_…';

    button('Simpan dan terbitkan',()=>{
      if(!field.value.trim().startsWith('github_pat_')){error.textContent='Gunakan fine-grained token.';return}
      token=field.value.trim();field.value='';box.close();publish();
    }).className='applyEdit';
  }
  function lock(state){
    busy=state;process.disabled=state;save.disabled=undo.disabled=review.disabled=sourceBtn.disabled=state;
    list.toggleAttribute('aria-busy',state);
  }
  async function publish(){
    if(busy||conflict||!drafts.size)return;
    lock(true);status.textContent='Mengirim draf ke GitHub…';
    try{
      const response=await fetch(api+'/workflows/jadwal.yml/dispatches',{
        method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
        body:JSON.stringify({ref:'main',inputs:{mode:'jadwal',batch:batch()}})
      });
      if(!response.ok)throw Error('GitHub '+response.status+'. Periksa izin Actions atau gunakan Run workflow.');
      const run=await response.json().catch(()=>({}));
      status.textContent='Menunggu publikasi GitHub Pages…';
      for(let i=0;i<42;i++){
        await new Promise(resolve=>setTimeout(resolve,5000));
        if(Number.isSafeInteger(run.workflow_run_id)){
          const result=await fetch(api+'/runs/'+run.workflow_run_id,{cache:'no-store'}).then(r=>r.json()).catch(()=>({}));
          if(result.status==='completed'&&result.conclusion!=='success')throw Error('Publikasi gagal. Periksa Status publikasi.');
          if(result.status==='in_progress'||result.status==='queued')continue;
        }
        const live=await fetch('data.json?check='+Date.now(),{cache:'no-store'}).then(r=>r.json()).catch(()=>null);
        if(live?.lastBatch===nonce){
          drafts.clear();remember();count.textContent='Perubahan sudah terbit';status.textContent='Memuat ulang…';
          location.replace(location.pathname+'?saved='+nonce);return;
        }
      }
      throw Error('Belum terkonfirmasi. Periksa Status publikasi sebelum mencoba lagi.');
    }catch(e){token='';status.textContent=e.message;saveError=e.message;alerts();lock(false)}
  }
  function restoreDraft(){
    let pending;
    try{pending=JSON.parse(sessionStorage.getItem(storageKey))}catch{return}
    if(!pending||pending.version!==2)return;
    if(pending.nonce===data.lastBatch){remember();return}
    nonce=pending.nonce;
    for(const r of pending.items)drafts.set(keyOf(r),r);
    reconcile();
    paint(true);
    if(conflict)reviewDraft();
    else if(!drafts.size)node('span','Perubahan sudah tercatat.',strip);
  }
  function actions(title,prepare){
    const error=node('p','');error.setAttribute('role','alert');
    const bar=node('div','');bar.className='adminActions';
    button('Terapkan',()=>{
      try{stage(prepare());box.close()}catch(e){error.textContent=e.message}
    },bar).className='applyEdit';
    return bar;
  }
  function sourcesDialog(){
    open('Sumber jadwal');
    node('p','Tempel tautan tab Google Sheets yang dapat dibaca publik. Jika gid tidak ada, tab pertama digunakan. Kosongkan link yang belum ada. Pertahankan susunan kolom. Tanggal mengikuti Sheet dan periode TOD.');
    const staged=drafts.get('links')?.period;
    const chosen=staged?staged.value:originalPeriod;
    node('p','TOD terakhir · '+rangeText(data.tod)+' · '+(originalPeriod?'Manual':'Otomatis'));
    node('p','Rentang tiap Sheet dihitung ulang setelah Save changes. Gunakan batas manual jika rentang tidak sesuai.');
    const toggle=node('input','',node('label','Tentukan periode TOD secara manual '));
    toggle.type='checkbox';toggle.checked=!!chosen;toggle.style.width='auto';
    const start=node('input','',node('label','Mulai')),end=node('input','',node('label','Sampai'));
    start.type=end.type='date';
    start.value=chosen?.start||data.tod?.start||'';
    end.value=chosen?.end||data.tod?.end||'';
    toggle.onchange=()=>{start.disabled=end.disabled=!toggle.checked};
    toggle.onchange();
    const fields=[];
    for(const [i,name] of [[6,'CoW'],[2,'Jaga 1'],[3,'Jaga 2'],[4,'Jaga 3'],[7,'Jaga IMET'],[5,'Tahap 1'],[1,'Ikutan']]){
      const label=node('label',name),field=node('input','',label);
      field.type='url';field.value=sources[i].url;field.placeholder='Belum ada link';
      const r=data.tod?.ranges?.[i];
      node('small',!field.value?'Tanpa tautan':field.value!==urls[i]?'Menunggu penyimpanan':r?rangeText(r)+' · '+r.days+' hari':'Tanggal belum terbaca',label);
      fields.push([i,name,field]);
    }
    actions('Perbarui sumber jadwal',()=>{
      const links=[];
      for(const [i,name,field] of fields){
        const old=sources[i].url;
        if(old===field.value.trim())continue;
        if(!field.value.trim()){links.push([i,old,'']);continue}
        const url=new URL(field.value.trim());
        const id=url.pathname.match(/^\/spreadsheets\/d\/([\w-]{15,100})(?:\/|$)/)?.[1];
        const gid=new URLSearchParams(url.hash.slice(1)).get('gid')??url.searchParams.get('gid')??'0';
        if(url.origin!=='https://docs.google.com'||!id||!/^\d{1,12}$/.test(gid))throw Error('Periksa link '+name);
        const link='https://docs.google.com/spreadsheets/d/'+id+'/edit?gid='+gid;
        if(link!==old)links.push([i,old,link]);
      }
      const value=toggle.checked?{start:start.value,end:end.value}:null;
      if(value&&(!value.start||!value.end||value.start>value.end||Date.parse(value.end)-Date.parse(value.start)>366*86400000))
        throw Error('Periksa tanggal awal dan akhir TOD (selisih maksimal 366 hari).');
      if(!same(value,originalPeriod))return {links,period:{old:originalPeriod,value}};
      if(!links.length&&!staged)throw Error('Belum ada tautan atau periode yang berubah.');
      return {links};
    });
  }
  const names=Object.keys(dir).sort((a,b)=>dir[a][0].localeCompare(dir[b][0],'id'));
  const identity=k=>dir[k]?dir[k][0]+' · '+dir[k][2]+' · '+dir[k][1]:'Belum ada data';
  function edit(row){
    const id=row.closest('article').id.slice(1),r=data.rows[id];
    const raw=row.dataset.edit,senior=/^\d+$/.test(raw);
    const title=full(id)+' · '+times[id.at(-1)]+' · '+(senior?show(pos[+raw]):raw);
    open('Ubah petugas');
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
      if(!senior)index.add(new Option('Tambah petugas',current.length));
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
        if(!senior&&+index.value<current.length)select.add(new Option('Hapus dari pos ini','-'));
        for(const k of names){
          if(!dir[k][4]||current.includes(k)||!identity(k).toLowerCase().includes(q))continue;
          select.add(new Option(identity(k),k));
        }
        update();
      }
      select.onchange=update;filter.oninput=populate;index.onchange=populate;populate();
      const bar=actions(title,()=>{
        if(byId('release')?.checked)return {id,slot,old,reset:true};
        const k=select.value;
        if(!k)throw Error('Pilih pengganti terlebih dahulu.');
        if(senior)return {id,slot,old,person:k};
        const person=[...old];person.splice(+index.value,1,...(k==='-'?[]:[k]));
        return {id,slot,old,person};
      });
      if(data.admin?.[key]){
        const label=node('label','Kembali ke sumber',bar);
        const reset=node('input','',label);reset.type='checkbox';reset.id='release';
        reset.onchange=()=>{select.disabled=filter.disabled=reset.checked};
      }
    }
    draw();
  }
  const header=document.querySelector('header .top');
  const sourceBtn=button('Link Sheet',sourcesDialog,header);
  sourceBtn.className='sheetButton';
  const tools=byId('tools');
  const strip=document.createElement('div');strip.className='adminStrip';
  node('strong','Admin',strip);
  node('span','Klik baris untuk mengedit. Terapkan untuk pratinjau, lalu simpan semua perubahan.',strip);
  node('a','Jadwal publik ↗',strip).href='./';
  node('a','Status publikasi ↗',strip).href=repo+'/actions';
  tools.before(strip);
  const list=byId('list');
  // Show unresolved source cells, active draft conflicts and the last failed run per mode.
  const alertBox=document.createElement('section');
  alertBox.id='syncAlerts';alertBox.hidden=true;alertBox.setAttribute('role','status');
  byId('history').after(alertBox);
  let failedRuns=[],saveError='';
  function alerts(){
    const messages=[];
    for(const [key,note] of Object.entries(data.notes||{})){
      if(!note.startsWith('Perlu konfirmasi'))continue;
      const [id,slot]=key.split('/');
      messages.push(full(id)+' · '+times[id.at(-1)]+' · '+show(pos[slot])+' — '+note);
    }
    for(const warning of data.warnings||[]){
      const name=warning.match(/^Periksa nama (.*?) \(sumber /)?.[1];
      if(!name||!messages.some(m=>m.includes(name)))messages.push(warning);
    }
    if(conflict){
      for(const r of drafts.values()){
        if(r.links){if(r.links.some(([i,old])=>old!==urls[i]))messages.push('Link Sheet berubah. Periksa draf sumber.')}
        else if(!base[r.id]||!same(r.old,current(r)))messages.push(full(r.id)+' · '+times[r.id.at(-1)]+' · '+(pos[r.slot]||r.slot)+' — '+describe(r.old)+' sudah berubah menjadi '+describe(current(r))+'. Pilih Tinjau.');
      }
    }
    if(saveError)messages.push(saveError);
    alertBox.hidden=!messages.length&&!failedRuns.length;
    alertBox.replaceChildren();
    if(alertBox.hidden)return;
    node('strong','Perlu diperiksa',alertBox);
    const ul=node('ul','',alertBox);
    for(const message of new Set(messages))node('li',message,ul);
    for(const [mode,id] of failedRuns){
      const link=node('a',mode+' gagal · Lihat log GitHub ↗',node('li','',ul));
      link.href=repo+'/actions/runs/'+id;link.target='_blank';link.rel='noopener noreferrer';
    }
  }
  async function checkRuns(){
    if(document.hidden)return;
    try{
      const response=await fetch(api+'/workflows/jadwal.yml/runs?branch=main&per_page=50',{cache:'no-store'});
      if(!response.ok)return;
      const {workflow_runs:runs}=await response.json();
      const seen=new Set(),issues=[];
      for(const run of runs){
        const label=run.display_title;
        if(!['Sinkronisasi jadwal','Sinkronisasi kontak','Sinkronisasi semua','Penyimpanan admin','Publikasi situs'].includes(label)||run.status!=='completed'||seen.has(label)||!['success','failure','timed_out'].includes(run.conclusion))continue;
        seen.add(label);
        if(run.conclusion!=='success'&&Number.isSafeInteger(run.id))issues.push([label,run.id]);
        if(label==='Sinkronisasi semua'&&run.conclusion==='success'){seen.add('Sinkronisasi jadwal');seen.add('Sinkronisasi kontak')}
      }
      failedRuns=issues;alerts();
    }catch{}
  }
  alerts();checkRuns();setInterval(checkRuns,300000);

  const dock=node('aside','',document.body);dock.id='bulkDock';
  const handle=node('div','',dock);handle.className='bulkHandle';
  node('strong','⠿  Edit massal',handle);
  const content=node('div','',dock);content.className='bulkBody';
  const toggle=button('−',()=>minimize(!content.hidden),handle);
  toggle.setAttribute('aria-label','Minimalkan atau buka editor');
  const hide=button('×',()=>{dock.hidden=true;reopen.hidden=false},handle);
  hide.setAttribute('aria-label','Sembunyikan editor');
  const reopen=button('Edit massal',()=>{reopen.hidden=true;dock.hidden=false;minimize(false)},strip);
  reopen.hidden=true;
  const area=node('textarea','',content);area.rows=6;
  area.setAttribute('aria-label','Daftar perubahan jadwal');
  area.placeholder='30 des: Rizani (jaga 3 ruangan)\nJaga Ranap 30/12/26\nMba Eunike → Mba Dewi';
  node('small','Tambahkan Pagi atau Malam bila ada dua shift. Periksa hasil sebelum Save changes.',content);
  const actionsRow=node('div','',content);actionsRow.className='bulkButtons';
  const process=button('Proses daftar',processList,actionsRow);process.className='applyEdit';
  button('Bersihkan teks',()=>{area.value='';output.replaceChildren();area.focus()},actionsRow);
  const output=node('div','',content);output.setAttribute('role','status');output.className='bulkReport';
  function processList(){
    if(busy)return;
    output.replaceChildren();
    const {edits,reports}=parseBulk(area.value,data,pos);
    let n=0;
    for(const {line,label,id,slot,person,old} of edits){
      if(drafts.has(id+'/'+slot)){reports.push({line,message:'Sudah ada draf untuk pos ini. Tinjau dahulu.',bad:true});continue}
      if(drafts.size>=300){reports.push({line,message:'Batas 300 draf tercapai',bad:true});continue}
      stage({id,slot,person,old},true);n++;
      reports.push({line,message:label});
    }
    if(n)paint();
    const bad=reports.filter(r=>r.bad).length;
    node('strong',n+' draf baru · '+bad+' gagal · '+(reports.length-bad-n)+' dilewati',output);
    for(const r of reports.sort((a,b)=>a.line-b.line)){
      const message=node('div','Baris '+r.line+' · '+r.message,output);
      if(r.bad)message.className='bulkBad';
    }
    fit();
  }
  function minimize(state){
    content.hidden=state;toggle.textContent=state?'+':'−';toggle.setAttribute('aria-expanded',String(!state));fit();
  }
  function place(x,y){
    dock.style.right='auto';dock.style.bottom='auto';
    dock.style.left=Math.max(4,Math.min(x,innerWidth-dock.offsetWidth-4))+'px';
    dock.style.top=Math.max(4,Math.min(y,innerHeight-dock.offsetHeight-4))+'px';
  }
  function fit(){if(!dock.hidden&&dock.style.left)place(dock.offsetLeft,dock.offsetTop)}
  let drag;
  handle.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    const rect=dock.getBoundingClientRect();
    drag=[e.clientX-rect.left,e.clientY-rect.top];handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove=e=>{if(drag)place(e.clientX-drag[0],e.clientY-drag[1])};
  handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=()=>{drag=null};
  addEventListener('resize',fit);
  new ResizeObserver(()=>{dock.style.setProperty('--saveHeight',panel.hidden?'0px':panel.offsetHeight+10+'px');fit()}).observe(panel);
  minimize(false);
  restoreDraft();
  list.addEventListener('click',e=>{
    const row=e.target.closest('[data-edit]');
    if(!busy&&row&&!e.target.closest('a'))edit(row);
  });
  list.addEventListener('keydown',e=>{
    if(!busy&&e.target.matches('[data-edit]')&&['Enter',' '].includes(e.key)){e.preventDefault();edit(e.target)}
  });
}