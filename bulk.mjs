// Resolve against a stable roster so one line cannot accidentally redirect the next.
const months='jan feb mar apr mei jun jul agu sep okt nov des'.split(' ');
const clean=s=>s.toLowerCase().trim().replace(/^(?:(?:mba[k]?|bang|abang|dr\.?)\s+)+/,'').trim();
const datePattern=/\b(\d{1,2})(?:\s*[/.-]\s*|\s+)(\d{1,2}|jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|agu(?:stus)?|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)(?:[\s/.-]+(\d{4}|\d{2}))?\b/i;
function position(label,pos){
  const s=label.toLowerCase().replace(/\bjaga\b/g,'').replace(/\s+/g,'').replace(/ruangan|ranap|bangsal/g,'ruang');
  if(s==='cow')return 0;
  const n=s.match(/^(?:ruang|igd)(\d[rb]?)$|^(\d[rb]?)(?:ruang|igd)$/);
  if(!n)throw Error('Pos tidak dikenali');
  const i=pos.indexOf((s.includes('igd')?'IGD ':'Ruang ')+(n[1]||n[2]).toUpperCase());
  if(i<0)throw Error('Pos tidak ada');
  return i;
}
export function parseBulk(input,data,pos){
  const {rows,p}=data, keys=Object.keys(p), edits=new Map(), reports=[],blocked=new Set();
  let context;
  const fail=message=>{throw Error(message)};
  const find=(name,candidates=keys)=>{
    const q=clean(name);
    const found=[...new Set(candidates)].filter(k=>p[k]&&[p[k][0],p[k][1]].some(n=>clean(n)===q));
    if(found.length!==1)fail(found.length?'Nama ganda, gunakan nama lengkap':name+' tidak ditemukan');
    return found[0];
  };
  const report=(line,message,bad=false)=>reports.push({line,message,bad});
  for(const [i,raw] of input.split(/\r?\n/).entries()){
    const line=i+1;
    let s=raw.replace(/^\s*[-•*]+\s*/,'').replace(/\*/g,'').trim();
    if(!s)continue;
    try{
      const date=s.match(datePattern);
      if(date){
        context=null;
        const month=Number(date[2])||months.indexOf(date[2].toLowerCase().slice(0,3))+1;
        const scope=/\b(?:ranap|ruangan?|bangsal)\b/i.test(s.slice(0,date.index))?'ward':/\bigd\b/i.test(s.slice(0,date.index))?'igd':'';
        const shift=s.match(/\b(pagi|malam|P|M)\b/i)?.[1][0].toUpperCase();
        const ids=Object.keys(rows).filter(id=>+id.slice(8,10)===+date[1]&&+id.slice(5,7)===month&&(!date[3]||id.slice(0,4).endsWith(date[3]))&&(!shift||id.endsWith(shift)));
        if(!ids.length)fail('Tanggal atau shift tidak tersedia');
        context={ids,scope};
        s=s.replace(date[0],'').replace(/\b(?:pagi|malam|P|M)\b/i,'').replace(/^\s*(?:jaga\s+)?(?:ranap|bangsal|ruangan?|igd)?\s*[:,-]?\s*/i,'').trim();
        if(!s)continue;
      }else if(/^\s*(?:jaga\b|\d)/i.test(s)){context=null;fail('Periksa tanggal judul')}
      if(!context)fail('Tanggal belum jelas');
      const {ids,scope}=context;
      const explicit=s.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
      const pair=s.split(/\s*(?:-+>|=>|→|➡️?)\s*/);
      let matches=[],next;
      if(pair.length===2){
        next=find(pair[1]);
        const pool=[];
        for(const id of ids){
          const row=rows[id];
          pos.forEach((_,slot)=>{
            if(scope==='ward'&&slot>7||scope==='igd'&&slot>0&&slot<8)return;
            if(row[slot])pool.push({id,slot,old:row[slot]});
          });
          for(const [slot,people] of Object.entries(row.j)){
            if(scope==='ward'&&!slot.startsWith('7')||scope==='igd'&&slot.startsWith('7'))continue;
            for(const old of people)pool.push({id,slot,old});
          }
        }
        const source=pool.filter(x=>p[x.old]&&p[x.old].slice(0,2).some(n=>clean(n)===clean(pair[0])));
        if(!source.length){
          const prior=pool.filter(x=>x.old===next&&typeof x.slot==='number'&&
            clean((data.notes[x.id+'/'+x.slot]||'').replace(/^\((?:ganti|menggantikan)\s+|\)$/gi,''))===clean(pair[0]));
          if(prior.length===1){report(line,'Sudah sesuai · '+p[next][0]);continue}
          fail(pair[0]+' tidak bertugas pada tanggal dan area ini');
        }
        matches=source;
      }else if(explicit&&pair.length===1){
        next=find(explicit[1]);
        const slot=position(explicit[2],pos);
        matches=ids.map(id=>({id,slot,old:rows[id][slot]}));
      }else fail('Gunakan Lama → Baru atau Nama (Ruang 3)');
      if(matches.length!==1)fail('Lebih dari satu kemungkinan, tentukan shift atau pos');
      const {id,slot,old}=matches[0],key=id+'/'+slot;
      const label=id+' · '+(pos[slot]||slot);
      if(!/^62\d{8,14}$/.test(p[next][4]))fail('Kontak pengganti belum valid');
      const senior=typeof slot==='number';
      const current=senior?old:rows[id].j[slot];
      if(old===next){report(line,label+' sudah sesuai');continue}
      if(!senior&&current.includes(next))fail('Nama sudah di pos ini');
      const person=senior?next:current.map(k=>k===old?next:k);
      if(blocked.has(key))fail('Pos sudah bentrok');
      if(edits.has(key)){
        const first=edits.get(key);
        if(JSON.stringify(first.person)===JSON.stringify(person)){report(line,'Duplikat baris '+first.line);continue}
        edits.delete(key);blocked.add(key);fail('Bentrok dengan baris '+first.line+', kedua usulan dilewati');
      }
      edits.set(key,{id,slot,person,old:current,line,label:label+' · '+(p[old]?.[0]||'–')+' → '+p[next][0]});
    }catch(e){report(line,e.message,true)}
  }
  return {edits:[...edits.values()],reports};
}
