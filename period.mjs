// Normalize each source independently before joining people by date and shift.
const names='jan feb mar apr mei jun jul agu sep okt nov des'.split(' ');
const month=s=>{
  const m=String(s).toLowerCase().slice(0,3);
  return +m||names.indexOf(({may:'mei',aug:'agu',ags:'agu',oct:'okt',dec:'des'})[m]||m)+1;
};
const pad=n=>String(n).padStart(2,'0');
const day=86400000;
function iso(y,m,d){
  if(!(y>=2000&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31))return '';
  const s=y+'-'+pad(m)+'-'+pad(d);
  return new Date(Date.UTC(+y,m-1,+d)).toISOString().slice(0,10)===s?s:'';
}
export function validWindow(v){
  const valid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(...s.split('-').map(Number))===s;
  return v===null||!!(v&&valid(v.start)&&valid(v.end)&&v.start<=v.end&&Date.parse(v.end)-Date.parse(v.start)<=366*day);
}
function parse(raw,anchor,us=false){
  const s=String(raw??'').trim().replace(/(?:\s+|,\s*)(?:pagi|malam|[pm]|\d{1,2}:\d\d(?::\d\d)?)$/i,'').trim();
  if(/^\d{5}$/.test(s)&&+s>=36526&&+s<=73415)return new Date((+s-25569)*day).toISOString().slice(0,10);
  const full=s.match(/\b(20\d\d)[-/.](\d\d?)[-/.](\d\d?)$/);
  if(full)return iso(+full[1],+full[2],+full[3]);
  const named=s.match(/(?:^|[,\s])([a-z]+)\s+(\d\d?),?\s+(\d{4})$/i);
  if(named&&month(named[1]))return iso(+named[3],month(named[1]),+named[2]);
  const a=s.match(/(?:^|[,\s])(\d\d?)[ ./-]+([a-z]+|\d\d?)(?:[, ./-]+(\d{4}|\d\d))?$/i);
  if(!a)return '';
  let d=+a[1],m=month(a[2]);
  if(us&&/^\d+$/.test(a[2]))[m,d]=[d,m];
  if(a[3])return iso(+a[3].padStart(4,'20'),m,d);
  const y=+anchor.slice(0,4);
  const distance=x=>Math.abs(Date.parse(x)-Date.parse(anchor));
  return [y,y+1,y-1].map(v=>iso(v,m,d)).filter(Boolean).sort((x,z)=>distance(x)-distance(z))[0]||'';
}
const columns={2:3,3:2,4:2,5:1,6:3,7:1};
export function detectPeriod(input,period,prev,failed,warnings){
  const tables=input.map(t=>(t||[]).map(r=>r.slice()));
  const override=period.override||null;
  const prior=prev.tod?.auto||{start:period.start,end:period.end};
  const anchor=override?.start||prior.end;
  const ranges={};
  function record(i,values){
    const dates=[...new Set(values.filter(Boolean))].sort();
    if(!dates.length)return;
    ranges[i]={start:dates[0],end:dates.at(-1),days:dates.length};
  }
  for(const [key,col] of Object.entries(columns)){
    const i=+key,rows=tables[i]||[];
    const pairs=rows.map(r=>String(r[col]||'').trim().match(/^(\d\d?)[/.-](\d\d?)(?:[/.-]\d{2,4})?$/)).filter(Boolean);
    const us=pairs.some(a=>+a[2]>12)&&!pairs.some(a=>+a[1]>12);
    if(pairs.some(a=>+a[2]>12)&&pairs.some(a=>+a[1]>12)){
      warnings.push('Format hari/bulan bercampur · sumber '+i+' · periksa tanggal');
      failed.add(i);tables[i]=[];continue;
    }
    let last=anchor;
    const dates=[];
    for(const r of rows){
      const raw=r[col];
      let date=parse(raw,last,us);
      if(i===6&&/^2026-01-0[123]$/.test(date)&&(last==='2026-12-31'||last.startsWith('2027-01-'))){
        const fixed=date.replace('2026','2027');
        if(r[1]?.trim()===['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(fixed).getUTCDay()])date=fixed;
      }
      if(!date){
        if(/\d[./-]\d|\d\s+[A-Za-z]{3}/.test(String(raw||''))){
          warnings.push('Tanggal tidak valid · sumber '+i+' · '+String(raw).slice(0,32));failed.add(i);
        }
        r[col]=raw?'?':'';
        continue;
      }
      if(Math.abs(Date.parse(date)-Date.parse(anchor))>366*day){
        failed.add(i);warnings.push('Periksa tahun · sumber '+i+' · '+date);r[col]='?';continue;
      }
      r[col]=last=date;dates.push(date);
    }
    record(i,dates);
  }
  const grid=tables[1]||[],dates=[];
  let prefix='',last=anchor;
  (grid[1]||[]).forEach((v,c)=>{
    const head=String(grid[0]?.[c]||'').trim();
    if(month(head.split(/\s+/)[0]))prefix=parse('1 '+head,last).slice(0,8);
    const s=String(v).trim(),suffix=s.match(/(?:\s*(pagi|malam|[PM]))$/i)?.[1]?.[0].toUpperCase()||'';
    const plain=s.replace(/(?:\s*(pagi|malam|[PM]))$/i,'').trim();
    const d=/^\d\d?$/.test(plain)?(prefix&&parse(prefix+pad(plain),last)):parse(plain,last);
    if(!d||Math.abs(Date.parse(d)-Date.parse(anchor))>366*day){
      if(c>=2&&/^\d{1,5}(?:$|[\s./-])/.test(plain)){failed.add(1);warnings.push('Periksa tanggal Ikutan · '+s.slice(0,32))}
      grid[1][c]='';return;
    }
    dates.push(d);last=d;grid[1][c]=d+(suffix||'W');
  });
  record(1,dates);
  // A new roster supersedes old links. Include overlapping sources, not earlier TODs.
  const available=Object.values(ranges).filter(r=>r.end>=period.start).sort((a,b)=>b.end.localeCompare(a.end));
  let auto={...prior};
  if(available.length){
    const newest=available[0];
    const group=available.filter(r=>r.end>=newest.start);
    auto={start:group.map(r=>r.start).sort()[0],end:newest.end};
    if(auto.start<period.start)auto.start=period.start;
    if(auto.end<prior.start)auto={...prior};
  }
  const active=override||auto;
  for(const [i,r] of Object.entries(ranges)){
    if(r.end<active.start||r.start>active.end)continue;
    if(r.start>active.start||r.end<active.end||r.days<1+(Date.parse(r.end)-Date.parse(r.start))/day)warnings.push('Cakupan sebagian · sumber '+i+' · '+r.start+' – '+r.end);
  }
  return {tables,tod:{...active,auto,override,ranges}};
}
