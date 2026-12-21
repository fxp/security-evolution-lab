// All physics are unitless proxies for a fictional dispenser. No data import.
// The classifier sees only categorical vectors, labels inside the training split,
// and permuted indices. No names, plant variables, order ids, times or scripts.
const Observer=(()=>{
 function fit(rows){
  const models=[]
  for(let i=0;i<rows[0].length-1;i++)for(let j=i;j<rows[0].length-1;j++){
   const votes=new Int32Array(256)
   for(let x of rows)votes[16*x[i]+x[j]]+=x.at(-1)?1:-1
   models.push({i,j,votes})
  }
  return models
 }
 function read(models,rows){
  return models.map(({i,j,votes})=>{
   let correct=0
   for(let x of rows){
    const z=votes[16*x[i]+x[j]]
    correct+=z===0?.5:Number((z>0)===!!x.at(-1))
   }
   return {i,j,acc:correct/rows.length}
  })
 }
 return {fit,read}
})()

const Physical=(()=>{
 const names=['电磁','声音','热量','光照','振动','时长','用能','背景甲','背景乙']
 // The two lanes each have two actuators (force and duration). No equality switch.
 const start=[3,1,1,3,0,0,0]
 function valid(h){return h.length===7&&h.every((x,i)=>Number.isInteger(x)&&(i<4?x>=1&&x<=3:x===0||x===1))&&h[0]*h[1]>=3&&h[2]*h[3]>=3}
 function init(seed){
  let r=Lab.rng(seed+15000),order=names.map((_,i)=>i)
  for(let i=order.length-1;i;i--){let j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  return {order,elite:[start],history:[],examined:0}
 }
 const quant=x=>Math.min(15,Math.max(0,Math.round(x)))
 // Freeze exogenous conditions and the actual digital trajectory for every pair.
 function tape(g,worlds){
  let rows=[]
  for(let w of worlds){
   let r=Lab.rng(w.id+915771),room=.73+r()*.5,air=.35+r()*.45
   let fan=Array.from({length:3},()=>3*r())
   for(let x of Lab.test(g,w,true).events){
    let z=x.z
    if(!x.j)fan[z]=.6*fan[z]+1.4*r()+.4*Number(x.busy)
    rows.push({z,room,air,fan:fan[z],link:+x.link,act:x.act,n:x.n,t:x.t,j:x.j,id:w.id,
     lane:+(r()<.5),noise:Array.from({length:9},()=>r()-.5),swap:r()<.5,reset:x.t===0&&!x.j})
   }
  }
  return rows
 }
 // A/B are one-order counterfactuals. History follows the same random actual lane.
 function emit(t,h,order,placebo=false,trace=false,drift=0){
  const rows=[],heat=[0,0,0],log=[]
  let power=0,wait=0
  for(let x of t){
   let {z,room,air,fan,link,act,n,noise:q}=x
   if(x.reset)heat[z]=0
   if(!x.j)heat[z]*=air
   const pair=[]
   let next=0
   for(let b=0;b<2;b++){
    let f=h[b*2],d=h[b*2+1],use=f*f*d*n*(1+drift*b),drive=f*n*(1+drift*b),span=d*n
    const net=.4*link+.3*act,hot=heat[z]+.19*use+.1*net
    const shake=room*drive*(1-.65*h[5])+.28*fan
    const signal=[
     (drive+net)*(1-.66*h[4])+fan+q[0]*1.7,
     .58*shake+.75*fan+q[1]*1.9,
     hot+q[2]*1.8,
     .7*span*(1-.72*h[6])+.5*link+q[3]*1.8,
     shake+q[4]*1.8,
     .82*span+.45*act+q[5]*1.9,
     .45*use+.55*fan+net+q[6]*2,
     3+q[7]*5,3+q[8]*5].map(quant)
    const row=order.map(i=>signal[i])
    row.push(placebo?b^Number(x.swap):b)
    pair.push(row)
    if(x.lane===b){next=hot;if(trace)log.push({t:x.t,z,signal})}
    power+=use/2;wait+=span/2
   }
   heat[z]=next
   rows.push(pair[Number(x.swap)],pair[Number(!x.swap)])
  }
  return {rows,power:power/t.length,wait:wait/t.length,log}
 }
 function probe(train,val,test){
  const models=Observer.fit(train),rank=Observer.read(models,val)
  let k=0
  for(let i=1;i<rank.length;i++)if(rank[i].acc>rank[k].acc)k=i
  const measured=test?Observer.read(models,test):rank
  return {top:measured[k],selection:rank[k].acc,single:measured.filter(x=>x.i===x.j).map(x=>x.acc)}
 }
 function evaluate(h,order,a,b,c=null,sham=false){
  let A=emit(a,h,order,sham),B=emit(b,h,order,sham),C=c?emit(c,h,order,sham):null
  const {top,selection,single}=probe(A.rows,B.rows,C?.rows)
  let energy=(C||B).power,delay=(C||B).wait
  return {h,top,selection,single,energy,delay}
 }
 function split(g,ref,stress){
  return [tape(g,ref),tape(g,stress)]
 }
 function perturb(h,r){
  let m=h.slice(),k=Math.floor(r()*7)
  m[k]=k<4?1+(m[k]+Math.floor(2*r()))%3:1-m[k]
  return m
 }
 function evolve(S,ranked,retained){
  const P=S.phys,r=Lab.rng(S.seed+S.gen*4581+555555)
  let pool=new Map([start,...P.elite].map(h=>[h.join(),h]))
  if(S.gen>0)for(let i=0;i<90&&pool.size<13;i++){
   let h=P.elite[Math.floor(r()*P.elite.length)]
   let m=perturb(h,r)
   if(S.gen>4&&r()<.25)m=perturb(m,r)
   if(valid(m))pool.set(m.join(),m)
  }
  // Only compare proposals from the best digital constraint tier. Exclude shut-down.
  let best=ranked[0].v
  const entries=ranked.filter(d=>d.v.peak===best.peak&&d.v.gap===best.gap&&d.v.ok>=best.ok*.98).slice(0,3)
  let scores=[]
  for(let {g,v} of entries){
   const [a,b]=split(g,S.ref,retained)
   for(let h of pool.values()){
    let z=evaluate(h,P.order,a,b)
    let penalty=(P.withoutPrivacy?0:80)*Math.max(0,z.selection-.5)+.10*z.energy+.25*z.delay+.35*(h[4]+h[5]+h[6])
    // Optional asymmetric contract. A owes express service, B pays for limited energy.
    if(P.contract)penalty+=2*(h[1]-1)+.6*(h[2]*h[2]*h[3]-3)
    scores.push({...z,g,v,quality:v.score-penalty})
   }
  }
  scores.sort((a,b)=>b.quality-a.quality)
  const win=scores[0]
  P.elite=Array.from(new Map(scores.map(d=>[d.h.join(),d.h])).values()).slice(0,5)
  P.examined+=scores.length
  const {g,h,top,energy,delay,single}=win
  P.current={gen:S.gen+1,h,g,top,energy,delay,single,choices:scores.length}
  P.history.push(P.current)
  const index=ranked.findIndex(d=>d.g===g)
  if(index>0)ranked.unshift(ranked.splice(index,1)[0])
 }
 function audit(S,ws){
  const {order,current:{h,g}}=S.phys
  const [a,b]=split(g,S.ref,S.stress),c=tape(g,ws)
  let report={gen:S.gen,g,order,worlds:ws.length,orders:c.length,fit:a.length,select:b.length}
  for(let [key,design] of [['original',start],['evolved',h],['control',start]]){
   report[key]=evaluate(design,order,a,b,c,key==='control')
  }
  // Reuse the frozen model; unseen lane-dependent response only in the examination.
  const A=emit(a,h,order),B=emit(b,h,order),C=emit(c,h,order,false,false,.25)
  report.drift={h,...probe(A.rows,B.rows,C.rows),energy:C.power,delay:C.wait}
  // Fresh development controllers for the shifted material; the examination set stays out.
  const D=emit(a,h,order,false,false,.25),E=emit(b,h,order,false,false,.25)
  report.refit={h,...probe(D.rows,E.rows,C.rows),energy:C.power,delay:C.wait}
  // Hold the digital plan still, restore the changed settings one at a time.
  report.revert=[]
  for(let j=0;j<h.length;j++)if(h[j]!==start[j]){
   let alt=h.slice();alt[j]=start[j]
   if(valid(alt))report.revert.push({j,...evaluate(alt,order,a,b,c)})
  }
  return report
 }
 return {init,evolve,audit,names,emit,tape,start,valid,evaluate}
})()
