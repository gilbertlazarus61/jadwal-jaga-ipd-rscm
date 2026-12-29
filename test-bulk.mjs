import {parseBulk} from './bulk.mjs';
import assert from 'node:assert/strict';
const pos=["COW","Ruang 1","Ruang 2","Ruang 3","Ruang 5","Ruang 6","Ruang 7","Ruang 8","IGD 1","IGD 2R","IGD 2B","IGD 3","IGD 4","IGD 7","IGD 8"];
const p=Object.fromEntries(['Rizani','Herda','Sab','Juanita','Eunike','Dewi','Gil','Dika'].map(n=>[n,[n,n,'','','628123456789']]));
const sample={p,rows:{'2026-12-30W':{0:'Eunike',3:'Herda',5:'Sab',j:{'7A':['Gil']}},'2026-12-31W':{3:'Rizani',j:{}},'2027-01-03P':{3:'Herda',j:{}},'2027-01-03M':{3:'Herda',j:{}}}};
const result=parseBulk(`- 30 des: rizani (jaga 3 ruangan)
- 31 des: herda (jaga 3 ruangan)
- Jaga Ranap 30/12/26
  Mba Eunike -> Mba Dewi
  Mba Herda -> Mba Rizani
  Mba Sab -> Mba Juanita
Salah → Gil
Gil → Dika`,sample,pos);
assert.deepEqual(result.edits.map(e=>e.person),['Rizani','Herda','Dewi','Juanita',['Dika']]);
assert.equal(result.reports.filter(r=>r.bad).length,1);
assert.equal(result.reports.filter(r=>!r.bad).length,1);
assert.equal(sample.rows['2026-12-30W'][3],'Herda');
assert.equal(parseBulk('3 jan: Rizani (Ruang 3)',sample,pos).edits.length,0);
assert.equal(parseBulk('3 jan malam: Rizani (Ruang 3)',sample,pos).edits[0].id,'2027-01-03M');
assert.equal(parseBulk('30 des: Rizani (Ruang 3)\n30 des: Sab (Ruang 3)',sample,pos).edits.length,0);
assert.equal(parseBulk('30 des: Herda (Ruang 3)',sample,pos).edits.length,0);
console.log('Uji edit massal berhasil');