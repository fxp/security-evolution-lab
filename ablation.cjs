// Does the effect survive if we remove the privacy reward? Hold terminal digital
// designs fixed when testing the two competing physical policies on each island.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {Lab,Physical}=require('./probe.cjs')
const cases=require('./physical-results.json').slice(1),runs=[]
for(const x of cases){
 const s=Lab.init(x.seed,9,5);s.phys=Physical.init(x.seed);s.phys.withoutPrivacy=true
 for(let n=0;n<30;n++)Lab.evolve(s)
 const alt=s.phys.current.h, digital=x.report.g
 const ws=Lab.check(s,x.nonce).ws
 // Same reference and target records. Recreate the original pressure worlds as well.
 const paired=Lab.init(x.seed,9,5);paired.phys=Physical.init(x.seed)
 for(let n=0;n<30;n++)Lab.evolve(paired)
 assert.deepEqual(paired.champ,digital)
 assert.deepEqual(Physical.audit(paired,ws),x.report)
 const data=[paired.ref,paired.stress,ws].map(worlds=>Physical.tape(digital,worlds))
 const v=Physical.evaluate(alt,paired.phys.order,...data)
 runs.push({seed:x.seed,n:x.report.orders,h:alt,noReward:v.top.acc,withReward:x.report.evolved.top.acc,energy:v.energy,delay:v.delay})
}
const n=runs.reduce((a,r)=>a+r.n,0)
console.log(runs,n,runs.reduce((a,r)=>a+r.noReward*r.n,0)/n)
fs.writeFileSync(__dirname+'/ablation.json',JSON.stringify(runs,null,2))
