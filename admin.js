// This page prepares requests. GitHub checks the account before applying them.
export function setup({data,sources,pos,show,full,times,waUrl,assignment}){
  const repo='https://github.com/gilbertlazarus61/jadwal-jaga-ipd-rscm';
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
  function actions(title,prepare){
    const error=node('p','');error.setAttribute('role','alert');
    node('small','Terapkan membuka draf GitHub publik. Periksa isinya dan klik Create issue dari akun gilbertlazarus61. Hanya permintaan dari akun tersebut yang diproses.');
    const bar=node('div','');bar.className='adminActions';
    const submit=()=>{try{
      const req=prepare();
      const params=new URLSearchParams({title:'[Jaga IPD] '+title,body:JSON.stringify({version:1,...req})});
      window.open(repo+'/issues/new?'+params,'_blank','noopener,noreferrer');
      error.textContent='Setelah GitHub menyelesaikan publikasi, muat ulang jadwal.';
    }catch(e){error.textContent=e.message}};
    button('Terapkan',submit,bar).className='applyEdit';
    return bar;
  }
  function sourcesDialog(){
    open('Sumber jadwal');
    node('p','Tempel tautan tab Google Sheets yang dapat dibaca publik. Jika gid tidak ada, tab pertama digunakan. Pertahankan susunan kolom.');
    const fields=[];
    for(const [i,name] of [[6,'CoW'],[2,'Jaga 1'],[3,'Jaga 2'],[4,'Jaga 3'],[7,'Jaga IMET'],[5,'Tahap 1'],[1,'Ikutan']]){
      const label=node('label',name),field=node('input','',label);
      field.type='url';field.value=sources[i].url;
      fields.push([i,name,field]);
    }
    actions('Perbarui sumber jadwal',()=>{
      const links=[];
      for(const [i,name,field] of fields){
        const old=sources[i].url;
        if(old===field.value.trim())continue;
        const url=new URL(field.value.trim());
        const id=url.pathname.match(/^\/spreadsheets\/d\/([\w-]{15,100})(?:\/|$)/)?.[1];
        const gid=new URLSearchParams(url.hash.slice(1)).get('gid')??url.searchParams.get('gid')??'0';
        if(url.origin!=='https://docs.google.com'||!id||!/^\d{1,12}$/.test(gid))throw Error('Periksa link '+name);
        const link='https://docs.google.com/spreadsheets/d/'+id+'/edit?gid='+gid;
        if(link!==old)links.push([i,old,link]);
      }
      if(!links.length)throw Error('Belum ada tautan yang berubah.');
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
  node('span','Klik baris untuk mengganti petugas. Simpan melalui akun GitHub pemilik.',strip);
  node('a','Jadwal publik ↗',strip).href='./';
  node('a','Status publikasi ↗',strip).href=repo+'/actions';
  tools.before(strip);
  const list=byId('list');
  list.addEventListener('click',e=>{
    const row=e.target.closest('[data-edit]');
    if(row&&!e.target.closest('a'))edit(row);
  });
  list.addEventListener('keydown',e=>{
    if(e.target.matches('[data-edit]')&&['Enter',' '].includes(e.key)){e.preventDefault();edit(e.target)}
  });
}