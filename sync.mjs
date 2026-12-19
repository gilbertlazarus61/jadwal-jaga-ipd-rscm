import fs from 'node:fs';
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
  const endpoints=[base+'/gviz/tq?tqx=out:csv&headers=0&sheet='+encodeURIComponent(tab)];
  if(gid)endpoints.unshift(base+'/export?format=csv&gid='+gid);
  for(const endpoint of endpoints){
    try{
      const res=await fetch(endpoint,{signal:AbortSignal.timeout(35000)});
      if(!res.ok||res.headers.get('content-type')?.includes('html'))continue;
      const rows=csv(await res.text());
      if(rows.length>5){console.log(label,rows.length);return rows}
    }catch{console.warn(label,'gagal diunduh')}
  }
  throw Error(label+' tidak dapat dibaca secara publik');
}
await Promise.all([0,1,2,3,4,5,6,8].map(read));