const norm=s=>String(s??'').trim().toLowerCase().replace(/^dr\.\s*/,'').replace(/[^a-z0-9]/g,'');
const pad=x=>String(x).padStart(2,'0');
const months='jan feb mar apr mei jun jul agu sep okt nov des'.split(' ');
function month(x){
  const m=String(x).trim().toLowerCase().slice(0,3);
  return Number(m)||months.indexOf(({dec:'des',oct:'okt',may:'mei',aug:'agu'})[m]||m)+1;
}
// Dates without a year use the active TOD, including December–January rollovers.
function iso(y,m,d){
  const key=y+'-'+pad(m)+'-'+pad(d);
  return y>=2000&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31&&
    new Date(key+'T00:00:00Z').toISOString().slice(0,10)===key?key:'';
}
function date(value,year){
  const s=String(value??'').trim();
  const full=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if(full)return iso(+full[1],+full[2],+full[3]);
  const m=s.match(/(?:^|[,\s])(\d{1,2})[ ./-]+([A-Za-z]+|\d{1,2})(?:[ ./-]+(\d{4}|\d{2}))?$/);
  if(!m)return '';
  return iso(m[3]?+m[3].padStart(4,'20'):year,month(m[2]),+m[1]);
}
function sourceDates(start){
  let y=+start.slice(0,4),prior=+start.slice(5,7);
  return value=>{
    const d=date(value,y);
    if(!d)return '';
    const m=+d.slice(5,7);
    if(prior-m>6)y++;
    else if(m-prior>6)y--;
    prior=m;
    const result=date(value,y);
    if(result)y=+result.slice(0,4);
    return result;
  };
}
const positions=['COW','Ruang 1','Ruang 2','Ruang 3','Ruang 5','Ruang 6','Ruang 7','Ruang 8','IGD 1','IGD 2R','IGD 2B','IGD 3','IGD 4','IGD 7','IGD 8','IMET 1','IMET 2'];
// Date column, then source column -> position index. Duplicate dates are morning then night.
const mapping={2:[3,{4:8,5:1}],3:[2,{3:9,6:10,7:2}],4:[2,{3:11,4:12,5:3}],5:[1,{3:13,4:14,5:6,6:7,7:4,8:5}],6:[3,{4:0}],7:[1,{3:15,4:16}]};
const aliases={
  2:{kevin:'Upin',rakhmah:'Rakhma',cela:'Marcella'},
  3:{safira:'Fira',mikhael:'Miki',nisja:'Annisa Layalia W',della:'Della Puspita Sari',mario:'Mario'},
  4:{nisa:'Ifa',hana:'Nana',dhila:'Fadhilah',abdillah:'Abi',athaza:'Atha',vania:'Cut Vania Syarira',niken:'Niken Rachma Sayekti'},
  5:{egi:'Egie',elisah:'Elisa',reva:'Revania',agus:'Agustien',nabila:'Bila',febby:'Valen',vera:'Tata',sabrine:'Sab'},
  7:{faatih:'Muhammad Al Faatih'},
  6:{adrian:'Andrian Wiraguna',wahyu:'Wahyu Permatasari',tasha:'Natasha',kiki:'Rizki Febriawan',pratiwi:'Pratiwi Indah Palupi'}
};
function schedule(t,p,year,prev,now,period,failed=new Set()){
  const all=Object.keys(p), rows={},official={},manual={}, notes={},locks={}, changes=[], warnings=[];
  function lookup(s,i){
    let n=norm(s);
    if(!n||['tidakada','belumadadata','kosong'].includes(n))return '';
    n=norm(aliases[i]?.[n]||s);
    if(Object.hasOwn(p,n))return n;
    const batch=['','Juli 2026','Juli 2023','Januari 2024','Juli 2024','2025|Januari 2026','2022|Januari 2023','2025'][i];
    const candidates=all.filter(k=>norm(p[k][0])===n);
    const match=candidates.filter(k=>new RegExp(batch).test(p[k][2]));
    if(match.length===1)return match[0];
    if(i===1){
      const a=all.filter(k=>p[k][2]===batch && (k.startsWith(n)||k.endsWith(n)||p[k][1].split(' ').some(w=>norm(w)===n)));
      if(a.length===1)return a[0];
    }else if(candidates.length===1)return candidates[0];
    warnings.push('Periksa nama '+s+' (sumber '+i+')');return '?'+s;
  }
  // Combine all available calendars, even when there is no recap or junior grid.
  const first=period.archiveStart, start=period.start, dates=new Map(),junior={};
  const add=id=>{
    const d=id.slice(0,10);
    if(d<first||!d)return;
    if(!dates.has(d))dates.set(d,new Set());
    dates.get(d).add(id.at(-1));
  };
  const recapDate=sourceDates(year+'-11-01');
  for(const row of (t[0]||[]).slice(2)){
    const d=recapDate(row[0]);
    if(!d||d<first)continue;
    const id=d+(/pagi/i.test(row[1])?'P':/malam/i.test(row[1])?'M':'W');
    if(manual[id]){warnings.push('Shift ganda di rekap '+id);continue}
    add(id);manual[id]=[];
    for(let j=0;j<15;j++){
      const cell=row[j+3]||'',name=cell.split('\n')[1]?.split(' ·')[0].trim();
      const note=cell.match(/\((?:tukar|ganti|menggantikan)[^)]*\)/i)?.[0];
      if(note)notes[id+'/'+j]=note;
      manual[id][j]=!cell?'':norm(name)==='aleksandertryutomo'?'aleksandertryhutomo':lookup(name||cell.split('\n')[0],0);
    }
  }
  const sourceOf={};
  for(const [index,[col,map]] of Object.entries(mapping)){
    const i=+index,groups={},parse=sourceDates(start);
    for(const j of Object.values(map))sourceOf[j]=i;
    let prior='';
    for(const row of t[i]||[]){
      const hint=String(row[i===5||i===7||i===6?2:1]||'').trim();
      if(/\(TG\)/i.test(hint))continue;
      let d=parse(row[col]);
      const shift=/\bpagi\b/i.test(hint)||/^P$/i.test(hint)?'P':/\bmalam\b/i.test(hint)||/^M$/i.test(hint)?'M':'';
      if(!d&&!row[col]&&shift==='M')d=prior;
      if(i===6&&/^2026-01-0[123]$/.test(d)&&(prior==='2026-12-31'||prior.startsWith('2027-01-'))){
        const corrected=d.replace('2026','2027');
        const expected=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(corrected).getUTCDay()];
        if(row[1]?.trim()===expected)d=corrected;
      }
      if(!d)continue;
      prior=d;
      if(d<first)continue;
      (groups[d]??=[]).push({row,shift});
    }
    if(t[i]?.length&&!Object.keys(groups).length){warnings.push('Tanggal tidak terbaca · sumber '+i);failed.add(i)}
    for(const [d,list] of Object.entries(groups)){
      if(list.length>2){warnings.push('Tanggal ganda '+d+' · sumber '+i);continue}
      list.forEach(({row,shift},k)=>{
        const id=d+(shift||(list.length===1?'W':k?'M':'P'));
        add(id);official[id]??=[];
        for(const [c,j] of Object.entries(map))official[id][j]=lookup(row[c],i);
      });
    }
  }
  const grid=t[1]||[],parseMonth=sourceDates(start);
  let prefix='';
  (grid[1]||[]).forEach((label,c)=>{
    const header=String(grid[0]?.[c]||'').trim();
    if(month(header))prefix=parseMonth('1 '+header).slice(0,8);
    const x=String(label).trim().match(/^(\d{1,2})\s*([PM]?)$/i);
    if(!x||!prefix)return;
    const d=date(prefix+pad(x[1]),year);
    if(!d||d<first)return;
    const id=d+(x[2].toUpperCase()||'W');
    add(id);
    const group=junior[id]={};
    for(const r of grid.slice(2)){
      if(!/^\d+$/.test(r[0])||!r[c])continue;
      const pos=r[c].trim().toUpperCase();
      if(!/^(7[ABC]|[RB]\d*|TG[ABC]?)$/.test(pos)){warnings.push('Periksa posisi '+id+' '+pos);continue}
      const k=lookup(r[1],1);
      if(k&&!k.startsWith('?'))(group[pos]??=[]).push(k);
    }
  });
  if(grid.length&&!Object.keys(junior).length){warnings.push('Tanggal ikutan tidak terbaca');failed.add(1)}
  // Preserve the archive and published manual corrections. Empty placeholder days
  // may change from weekday to split shifts when a holiday roster arrives.
  const existing=Object.keys(prev.rows||{});
  for(const id of existing){
    const d=id.slice(0,10);
    if(d<start||!dates.has(d)||Object.keys(prev.admin||{}).some(k=>k.startsWith(id+'/')))add(id);
  }
  const end=[period.end,...dates.keys()].sort().at(-1);
  if(Date.parse(end)-Date.parse(start)>366*86400000)throw Error('Periksa tahun dan periode TOD');
  for(let ms=Date.parse(start);ms<=Date.parse(end);ms+=86400000){
    const d=new Date(ms).toISOString().slice(0,10);
    if(!dates.has(d))dates.set(d,new Set());
  }
  for(const [d,shifts] of [...dates].sort(([a],[b])=>a.localeCompare(b))){
    const split=shifts.has('P')||shifts.has('M')||(!shifts.size&&[0,6].includes(new Date(d).getUTCDay()));
    const suffixes=split?['P','M']:['W'];
    if(split&&Object.keys(prev.admin||{}).some(k=>k.startsWith(d+'W/'))){
      warnings.push('Periksa perubahan shift dengan koreksi admin '+d);suffixes.push('W');
    }
    for(const suffix of suffixes){
      const id=d+suffix;
      rows[id]={};manual[id]??=Array(17).fill('');official[id]??=[];
      if(split&&official[d+'W']?.[0])official[id][0]||=official[d+'W'][0];
    }
  }
  const label=k=>p[k]?.[0]||k||'–';
  for(const [id,out] of Object.entries(rows)){
    const before=prev.rows?.[id];
    for(let j=0;j<17;j++){
      const key=id+'/'+j, m=manual[id][j], o=official[id][j], last=prev.manual?.[id]?.[j];
      // Dika wins on initial conflicts and on subsequent edits. A tagged exchange stays pinned.
      const pinned=m&&(notes[key]||(!before&&o&&m!==o)||(before&&last!==m)||prev.locks?.[key]);
      if(pinned)locks[key]=true;
      const edit=prev.admin?.[key];
      if(!edit&&before&&o===undefined&&(id.slice(0,10)<start||failed.has(sourceOf[j]))&&before[j]!==undefined){
        out[j]=before[j];
        if(prev.notes?.[key])notes[key]=prev.notes[key];
        if(prev.locks?.[key])locks[key]=true;
        continue;
      }
      let v=edit?edit.person:pinned?m:o||m||'';
      if(edit)notes[key]=edit.note;
      if(v.startsWith('?')){
        // Retain the last known assignment only for this unresolved cell.
        const raw=v.slice(1).trim();
        const candidates=raw.split('/').map(s=>s.trim());
        const known=candidates.length>1&&candidates.every(s=>all.some(k=>norm(p[k][0])===norm(s)));
        v=before?.[j]&&Object.hasOwn(p,before[j])?before[j]:'';
        notes[key]='Perlu konfirmasi'+(known?' · '+candidates.join(' / '):'')+(v?' · Nama terakhir ditampilkan':'');
        console.warn('Perlu konfirmasi',id,positions[j]);
      }

      out[j]=v;
      if(before&&before[j]!==undefined&&before[j]!==v)changes.push([id,positions[j],label(before[j]),label(v),notes[key]||'']);
    }
    out.j=junior[id]??((id.slice(0,10)<start||failed.has(1))?structuredClone(before?.j||{}):{});
    for(const [key,edit] of Object.entries(prev.admin||{})){
      if(!key.startsWith(id+'/j/'))continue;
      const code=key.split('/')[2];
      if(edit.people.length)out.j[code]=[...edit.people];
      else delete out.j[code];
    }
    if(Object.values(out.j).flat().some(k=>k.startsWith('?')))throw Error('Cek nama junior '+id);
    if(before)for(const pos of new Set([...Object.keys(before.j),...Object.keys(out.j)])){
      const names=a=>(a[pos]||[]).map(label).sort().join(', ')||'–';
      if(names(before.j)!==names(out.j))changes.push([id,pos,names(before.j),names(out.j),'']);
    }
  }
  if(!Object.keys(rows).length)throw Error('Rentang jadwal tidak lengkap');
  const day=stamp=>new Date(Date.parse(stamp)+25200000).toISOString().slice(0,10);
  const swaps=changes.filter(c=>c[4]);
  return {rows,manual,locks,notes,checked:now,updated:(changes.length||Object.keys(rows).some(id=>!prev.rows?.[id]))?now:prev.updated||now,
    changes:changes.length?changes:prev.changes||[],day:day(now),swaps:[...(prev.day===day(now)?prev.swaps:[]),...swaps],warnings:[...new Set(warnings)]};
}


export {schedule,positions,norm};
