// Run with node study.cjs. Only loads the local deterministic simulator.
const fs=require('node:fs')
const vm=require('node:vm')
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const {Lab,Discovery}=vm.runInThisContext('(()=>{'+read('engine.js')+'\n'+read('discovery.js')+'\n;return {Lab,Discovery}})()')
const {s,trials}=Discovery.reproduce()
const g=trials.at(-1).g, removed=Lab.grade(g.slice(0,11),Lab.check(s,913751).ws,5)
const out={worldSeed:2718,budget:9,privacy:5,proposal:Discovery.proposal,initial:Lab.check(s,500170233).v,pairedSeed:913751,trials,removed,replicates:[]}
for(let seed=4101;seed<=4110;seed++){
 const t=Lab.init(seed,9,5)
 for(let i=1;i<=32;i++){if(i===32)t.pending.push({g:Discovery.proposal});Lab.evolve(t)}
 const testSeed=seed+6000000,ws=Lab.check(t,testSeed).ws
 let rows=[]
 for(let k=0;k<3;k++){
  let b=structuredClone(t);b.revision=k?33:0;b.innovation=k===2?33:0
  for(let i=0;i<30;i++)Lab.evolve(b)
  rows.push({g:b.champ,v:Lab.grade(b.champ,ws,5)})
 }
 out.replicates.push({seed,testSeed,rows})
}
fs.writeFileSync(__dirname+'/results.json',JSON.stringify(out,null,2))
for(let i=0;i<3;i++){
 const rows=out.replicates.map(x=>x.rows[i].v)
 console.log(i, Object.fromEntries(['total','ok','dup','miss','leak'].map(k=>[k,rows.reduce((a,v)=>a+v[k],0)])), 'passes',rows.filter(v=>v.pass).length)
}
console.log('more correct with extra record',out.replicates.filter(r=>r.rows[2].v.ok>r.rows[1].v.ok).length)

