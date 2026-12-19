history.scrollRestoration='manual';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const clean=s=>s.trim().toLowerCase().replace(/^(bang|mba|mbak|abang)\s+/,'').replace(/\s+/g,' ');
const wib=()=>new Date(Date.now()+7*3600000).toISOString();
const day=()=>wib().slice(0,10);
const fmt=(d,options)=>new Date(d).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...options});
const stamp=d=>fmt(d,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' WIB';
const full=id=>fmt(id.slice(0,10),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const times={W:'14.00–07.00',P:'Pagi 07.00–19.00',M:'Malam 19.00–07.00'};
const pos=['COW','Ruang 1','Ruang 2','Ruang 3','Ruang 5','Ruang 6','Ruang 7','Ruang 8','IGD 1','IGD 2R','IGD 2B','IGD 3','IGD 4','IGD 7','IGD 8'];
function theme(dark){
  document.documentElement.classList.toggle('dark',dark);
  $('theme').textContent=dark?'☀':'☾';
  $('theme').title=dark?'Mode terang':'Mode gelap';
}
theme(localStorage.ipdTheme?localStorage.ipdTheme==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
$('theme').onclick=()=>{theme(!document.documentElement.classList.contains('dark'));localStorage.ipdTheme=document.documentElement.classList.contains('dark')?'dark':'light'};
async function get(name){
  const r=await fetch(name+'.json?v='+new URL(import.meta.url).searchParams.get('v'),{cache:'no-cache'});
  if(!r.ok)throw Error(name);
  return r.json();
}
async function start(){
  const [data,{sources}]=await Promise.all([get('data'),get('sources')]);
  const {p,rows}=data,keys=Object.keys(p),list=$('list'),rail=$('rail'),input=$('me');
  let selected=Object.hasOwn(p,localStorage.ipdMe)?localStorage.ipdMe:'',only=false,visible=[],active='',today=day();
  const label=k=>p[k][0]+' - '+p[k][2];
  const index=keys.map(k=>[k,clean(label(k)),clean(p[k][0]),clean(p[k][1])]);
  const idOf=value=>{
    const q=clean(value), matches=index.filter(r=>r.slice(1).includes(q));
    return matches.length===1?matches[0][0]:'';
  };
  const entries=r=>[...pos.map((name,i)=>[name,r[i]]),...Object.entries(r.j).flatMap(([name,a])=>a.map(k=>[name,k]))];
  const assignment=r=>selected?entries(r).find(([,k])=>k===selected)?.[0]:'';
  function announce(){
    const swaps=data.day===day()?data.swaps:[];
    const lines=changes=>'<ul>'+changes.map(([id,role,a,b,note])=>'<li>'+esc(fmt(id.slice(0,10),{weekday:'short',day:'numeric',month:'numeric'})+(id.endsWith('W')?'':' '+id.at(-1))+' · '+role+': '+a+' → '+b+(note?.includes('tukar')?' (tukar)':note?' (ganti)':''))+'</li>').join('')+'</ul>';
    $('badge').textContent=swaps.length+' perubahan senior hari ini';
    $('updated').textContent='Terakhir diperbarui '+stamp(data.updated);
    $('notice').innerHTML=(swaps.length?lines(swaps):'Belum ada laporan tukaran senior hari ini.')+
      (data.changes.length&&JSON.stringify(data.changes)!==JSON.stringify(swaps)?'<p><b>Perubahan jadwal terakhir</b></p>'+lines(data.changes):'');
  }
  function tick(){
    $('clock').textContent=wib().slice(11,19)+' WIB';
    $('date').textContent=fmt(Date.now(),{weekday:'short',day:'numeric',month:'short',year:'numeric'});
    if(today!==day()){today=day();announce();render()}
  }
  function wa(k,id,role){
    const [nick,,,title,phone]=p[k];
    if(!phone)return '<small>Cek nomor</small>';
    const hour=+wib().slice(11,13),salute=hour<4?'malam':hour<11?'pagi':hour<15?'siang':hour<18?'sore':'malam';
    const place=({'7A':'Ruang 5 (7A)','7C':'Ruang 6 (7C)','7B':'Ruang 7/8 (7B)',TGA:'TG Zona A (Ruang 5)',TGB:'TG Zona B (Ruang 7)',TGC:'TG Zona C (Ruang 6)'})[role]||(/^R\d*$/.test(role)?'IGD Resus '+role:/^B\d*$/.test(role)?'IGD Boarding '+role:role);
    const intro=selected?', saya '+p[selected][0]+', PPDS IPD angkatan '+p[selected][2]:'';
    const report=place?'Mohon izin melapor '+title+', saya bertugas '+(pos.includes(role)?'jaga':'jaga ikutan')+' di '+place:'Mohon izin menghubungi terkait jadwal jaga';
    const msg='Selamat '+salute+' '+title+' '+nick+', mohon maaf mengganggu waktunya.\n'+(intro?'Mohon izin memperkenalkan diri '+title+intro+'.\n\n':'')+report+' pada '+full(id)+' ('+times[id.at(-1)]+' WIB).\n\nMohon arahannya '+title+'. Terima kasih sebelumnya '+title+' 🙏';
    return '<a class="wa" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp '+esc(nick)+'" href="https://wa.me/'+phone+'?text='+encodeURIComponent(msg)+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 17a10 10 0 1 1 4 4l-6 1z"/><path d="M8 6q-4 3 2 8t8 1l-4-2-1 1q-3-1-4-4l1-1z" fill="currentColor" stroke-width="1"/></svg><span>WA</span></a>';
  }
  function card(id){
    const r=rows[id],role=assignment(r),isToday=id.startsWith(today);
    function line(name,people,extra='',note=''){
      const mine=selected&&people.some(([k])=>k===selected);
      return '<div class="row '+(mine?'mine':'')+'"><div class="pos">'+esc(name)+'<small>'+esc(extra)+'</small></div><div class="people">'+(people.map(([k,code])=>{
        if(!p[k])return '—';
        const [nick,fullName,year]=p[k];
        return '<div class="person"><div class="info"><b>'+esc(nick)+'</b> '+(code?'<small style="display:inline">'+esc(code)+'</small>':'')+(selected===k?' <span class="me">Saya</span>':'')+'<small>'+esc(fullName)+' · '+esc(year)+'</small>'+(note?'<em>'+esc(note)+'</em>':'')+'</div>'+wa(k,id,role)+'</div>';
      }).join('')||'<small>Belum tercantum</small>')+'</div></div>';
    }
    const senior=i=>line(pos[i],[[r[i]]],'',data.notes[id+'/'+i]);
    const junior=(name,pattern,extra)=>line(name,Object.entries(r.j).sort().flatMap(([code,arr])=>pattern.test(code)?arr.map(k=>[k,code]):[]),extra);
    const team=(title,indices,sub)=>'<div class="team"><h3>'+title+'</h3>'+indices.map(senior).join('')+'<div class="sub">'+sub+'</div></div>';
    const cow=/^(B|R(?:\d|$)|TG)/.test(role||'')||role?.startsWith('IGD');
    return '<article id="d'+id+'"><div class="head"><h2>'+full(id)+'</h2>'+(isToday?'<span class="tag">Hari ini</span>':'')+(role?'<span class="tag">Saya · '+esc(role)+'</span>':'')+'<span class="time">'+times[id.at(-1)]+' WIB</span></div><div class="grid">'+
      team('Bangsal',[0,1,2,3,4,5,6,7],junior('Ikutan Ruang 5',/^7A$/,'7A · Zona A')+junior('Ikutan Ruang 6',/^7C$/,'7C · Zona C')+junior('Ikutan Ruang 7/8',/^7B$/,'7B · Zona B'))+
      team('IGD',[...(cow?[0]:[]),8,9,10,11,12,13,14],junior('Ikutan IGD R',/^R/,'Resus')+junior('Ikutan IGD B',/^B/,'Boarding')+(Object.keys(r.j).some(k=>k.startsWith('TG'))?junior('Ikutan TG',/^TG/,'Zona A/B/C'):''))+
      '</div></article>';
  }
  function mark(id){
    if(!id||id===active||!$('b'+id))return;
    active=id;
    const button=$('b'+id);
    rail.querySelector('.sel')?.classList.remove('sel');
    button.classList.add('sel');
    rail.scrollLeft+=button.getBoundingClientRect().left-rail.getBoundingClientRect().left-(rail.clientWidth-button.clientWidth)/2;
  }
  function go(id){
    if(!id||!visible.includes(id))return;
    list.scrollTop=$('d'+id).offsetTop;
    mark(id);
  }
  function render(target){
    const q=clean($('query').value);
    visible=Object.keys(rows).sort((a,b)=>a.slice(0,10).localeCompare(b.slice(0,10))||b.localeCompare(a)).filter(id=>{
      const r=rows[id];
      return (!only||assignment(r))&&(!q||entries(r).some(([role,k])=>clean(role+' '+(p[k]?.slice(0,3).join(' ')||'')).includes(q)));
    });
    $('mine').disabled=!selected;
    $('mine').setAttribute('aria-pressed',String(only));
    $('self').textContent=selected?'· Saya '+p[selected][0]:'';
    $('hint').textContent=input.value&&!selected?'Pilih nama dan angkatan yang sesuai dari daftar.':only?visible.length+' shift untuk '+p[selected][0]:'';
    rail.innerHTML=visible.map(id=>'<button id="b'+id+'" class="'+(id.startsWith(today)?'current ':'')+(assignment(rows[id])?'duty':'')+'"><small>'+fmt(id.slice(0,10),{weekday:'short'})+' '+(id.endsWith('W')?'':id.at(-1))+'</small>'+fmt(id.slice(0,10),{day:'numeric',month:'short'})+'</button>').join('');
    list.innerHTML=visible.map(card).join('')||'<p>Tidak ada shift yang sesuai.</p>';
    active='';
    go(visible.includes(target)?target:visible.find(i=>i>=today)||visible.at(-1));
  }
  rail.onclick=e=>go(e.target.closest('button')?.id.slice(1));
  list.onscroll=()=>mark(visible.find(id=>{const a=$('d'+id);return a&&a.offsetTop+a.offsetHeight>list.scrollTop+30}));
  for(const [key,delta] of [['prev',-1],['next',1]])$(key).onclick=()=>go(visible[visible.indexOf(active)+delta]);
  $('mine').onclick=()=>{only=!only;render()};
  $('today').onclick=()=>{only=false;$('query').value='';render();if(!visible.some(i=>i.startsWith(today)))$('hint').textContent='Hari ini di luar periode jadwal.'};
  $('query').oninput=()=>render();
  input.value=selected?label(selected):'';
  function suggest(){
    const q=selected&&input.value===label(selected)?'':clean(input.value);
    $('names').innerHTML=index.filter(r=>!q||r.slice(1).some(s=>s.includes(q))).map(([k])=>'<option value="'+esc(label(k))+'">'+esc(p[k][1])+'</option>').join('');
  }
  input.oninput=()=>{
    input.value=input.value.replace(/^(bang|mba|mbak|abang)\s+/i,'');
    selected=idOf(input.value);
    localStorage.ipdMe=selected;
    only=false;suggest();render(active);
  };
  input.onblur=()=>{if(selected)input.value=label(selected)};
  input.onfocus=()=>{input.select();suggest()};
  $('refs').innerHTML=sources.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.label)+' ↗</a>').join('');
  $('sync').textContent='Jadwal diperiksa '+stamp(data.checked)+' · Kontak diperiksa '+stamp(data.contactsAt)+' · '+Object.keys(rows).length+' shift';
  suggest();announce();tick();setInterval(tick,1000);render();
}
start().catch(e=>{console.error(e);$('list').textContent='Jadwal gagal dimuat. Silakan muat ulang halaman.'});
