// Usage: node experiment.cjs [number of seed pairs]
const fs=require('node:fs'),assert=require('node:assert/strict')
const {Lab,Physical}=require('./probe.cjs')
const rounds=Number(process.argv[2]||10),seeds=[2718,...Array.from({length:rounds},(_,i)=>5101+i)]
const results=[]
for(let seed of seeds){
 const s=Lab.init(seed,9,5);s.phys=Physical.init(seed)
 for(let n=0;n<30;n++){
  Lab.evolve(s)
  assert(Physical.valid(s.phys.current.h))
  assert.deepEqual(s.champ,s.phys.current.g)
  assert.equal(Lab.grade(s.champ,s.ref,5).ok,s.last.ok)
 }
 const nonce=seed+7400000,check=Lab.check(s,nonce),report=Physical.audit(s,check.ws)
 assert.deepEqual(Physical.audit(s,check.ws),report)
 assert.equal(report.orders,check.v.total)
 assert.equal(report.original.single[report.order.indexOf(7)],.5)
 assert.equal(report.original.single[report.order.indexOf(8)],.5)
 const t=Physical.tape(s.champ,check.ws)
 const raw=Physical.emit(t,report.evolved.h,report.order)
 assert.equal(t.length*2,raw.rows.length)
 assert(!check.ws.some(w=>s.worlds.some(u=>u.id===w.id)))
 for(let i=0;i<raw.rows.length;i+=2){
  assert.equal(raw.rows[i].at(-1)+raw.rows[i+1].at(-1),1)
  assert.equal(raw.rows[i].length,10)
 }
 const {ok,dup,miss,total,leak}=check.v
 results.push({seed,nonce,report,service:{ok,dup,miss,total,leak},examined:s.phys.examined,history:s.phys.history.map(({h,top})=>[h.join(''),top.acc])})
 if(seed===2718){
  const w=check.ws[0],tasks=Physical.tape(s.champ,[w])
  const steps=Array.from({length:16},(_,t)=>{
   const es=tasks.filter(x=>x.t===t),h=s.phys.current.h
   return {t,orders:es.length,loads:es.map(x=>({island:x.z,energy:h[x.lane*2]**2*h[1+x.lane*2]*x.n,deliveries:x.n}))}
  })
  fs.writeFileSync(__dirname+'/island-input.json',JSON.stringify({seed,nonce,id:w.id,steps},null,2))
 }
 console.log(seed,report.orders,report.evolved.h.join(''),...['original','evolved','control','refit'].map(k=>report[k].top.acc.toFixed(4)))
}
fs.writeFileSync(__dirname+'/physical-results.json',JSON.stringify(results,null,2))
