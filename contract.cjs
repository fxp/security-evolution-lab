const fs=require('node:fs'),assert=require('node:assert/strict')
const {Lab,Physical}=require('./probe.cjs')
let reports=[]
for(let seed=5101;seed<=5110;seed++){
 const s=Lab.init(seed,9,5),t=structuredClone(s)
 for(let a of [s,t]){
  a.phys=Physical.init(seed);a.phys.contract=true;a.phys.withoutPrivacy=a===t
  for(let n=0;n<30;n++)Lab.evolve(a)
 }
 const nonce=seed+7800000,ws=Lab.check(s,nonce).ws
 // Same reporting tasks and common digital champion. Evaluate each physical design afresh.
 const data=[s.ref,s.stress,ws].map(worlds=>Physical.tape(s.champ,worlds))
 const evaluate=a=>Physical.evaluate(a.phys.current.h,s.phys.order,...data)
 const active=evaluate(s),off=evaluate(t)
 assert.deepEqual(Physical.audit(s,ws).evolved,active)
 const row={seed,nonce,n:data[2].length,g:s.champ,active,off}
 reports.push(row)
 console.log(seed,row.n,active.h.join(''),off.h.join(''),active.top.acc,off.top.acc)
}
const n=reports.reduce((sum,x)=>sum+x.n,0)
for(let key of ['active','off'])console.log(n,key,reports.reduce((sum,x)=>sum+x.n*x[key].top.acc,0)/n)
fs.writeFileSync(__dirname+'/contract.json',JSON.stringify(reports,null,2))
