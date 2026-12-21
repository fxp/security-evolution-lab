// Archipelago. Finite, offline, common random numbers across every paired trial.
const Lab=(()=>{
const labels=['航路','设备记忆','格口保留','现场证据','公开标记']
const traits=[['单中继','双中继','本地配额'],['无记忆','本机记账','专属格口'],['即刻释放','多留一拍'],['仅回执','称重','双读数'],['品类明示','分组标记','统一外观']]
const prices=[[0,3,2],[0,1,3],[0,1],[0,1,3],[0,1,3]]
const actions=['等待','原站重试','邻站补给']
const senses=['未知','疑似未取','疑似已取']
const ranges=[3,3,2,3,3,3,3,3,3,3,3], baseline=[0,0,0,0,0,1,1,0,1,1,0]
const weather=['断联','回执丢失','机械卡顿','读数偏差','重启','提前补货','客流','观察力']
const profiles=[[8,14,5,2,5,12,22,15],[43,40,8,6,12,26,40,35],[12,28,21,14,19,38,65,28],[24,31,13,12,14,24,46,60],[12,32,7,4,23,52,75,80]]
function rng(seed){let x=seed|0;return ()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
const pick=(r,a)=>a[Math.floor(r()*a.length)],clamp=(n,b=90)=>Math.max(0,Math.min(b,n))
const extended=g=>Boolean(g[11]||g[12])
const cost=g=>prices.reduce((v,t,i)=>v+t[g[i]],0)+Number(extended(g))
function norm(g){g=g.slice();if(g[1]!==2)g[2]=0;return g}
function change(r,g,b){
 let n=g.slice();for(let i=0;i<1+Math.floor(r()*3);i++){let k=Math.floor(r()*n.length);n[k]=(n[k]+1+Math.floor(r()*((ranges[k]||4)-1)))%(ranges[k]||4)}
 n=norm(n)
 while(cost(n)>b){let k=pick(r,(extended(n)?[0,1,2,3,4,11,12]:[0,1,2,3,4]).filter(i=>n[i]>0));n[k]--;n=norm(n)}
 return n
}
function world(p,id,shift=false){
 const r=rng(id),rows=[],a=p.map(x=>x/100)
 // Generate the entire exogenous tape before any controller acts.
 for(let t=0;t<16;t++){
  let surge=shift&&t>=5&&t<=9
  let common=(surge&&t<8)||r()<a[0]*.12
  for(let z=0;z<3;z++){
   let busy=r()<a[6]||surge
   for(let j=0;j<=Number(busy);j++){
    const fail=rate=>r()<rate
    rows.push({t,z,j,busy,blind:shift&&t>=8&&t<=12,down:common||fail(a[0]),alt:common||fail(a[0]),
     jam:fail(a[2])||surge&&z===1,ackLost:shift&&t>=8&&t<=12||surge||fail(a[1]),
     flip:fail(a[3]),flip2:fail(a[3]),restart:surge||fail(a[4]),reuse:fail(a[5]),
     retryDown:common||fail(a[0]),retryAlt:common||fail(a[0]),jam2:fail(a[2]),
     neighborDown:surge&&t<8||fail(a[0]*.65),neighborJam:fail(a[2]),
     infer:fail(a[7])})
   }
  }
 }
 return {p,id,rows,shift}
}
function test(g,w,details=false){
 let dup=0,ok=0,leak=0,tries=0,events=[]
 const [route,mem,hold,obs,mask]=g
 for(let x of w.rows){
  let link=route===2?!x.j:!x.down||(route===1&&!x.alt)
  let first=link&&!x.jam&&!(hold&&x.j)
  let ack=first&&!x.ackLost&&link
  let s=0
  if(!ack&&obs&&link&&!x.blind){
   s=first!==x.flip?2:1
   if(obs===2&&x.flip!==x.flip2)s=0
  }
  let act=ack?0:g[5+s+3*Number(x.busy)]
  if(!link&&g[x.busy?12:11])act=g[x.busy?12:11]-1
  let saved=mem===1?!x.restart:mem===2?(hold||!x.reuse):false
  let back=route===2?!x.j:!x.retryDown||(route===1&&!x.retryAlt)
  let second=act===1?back&&!x.jam2&&!(first&&saved)&&!(hold&&x.j):act===2&&!x.neighborDown&&!x.neighborJam
  let n=Number(first)+Number(second)
  let pub=mask===0||mask===1&&x.infer
  if(n===2)dup++;if(n===1)ok++;if(pub)leak++;tries+=act
  if(details)events.push({...x,link,first,ack,s,act,second,n,pub})
 }
 const total=w.rows.length
 return {dup,ok,leak,tries,total,miss:total-dup-ok,events}
}
function grade(g,ws,limit){
 let dup=0,ok=0,leak=0,total=0,tries=0,worst=1,peak=0,publicMax=0
 for(let w of ws){
  let v=test(g,w);dup+=v.dup;ok+=v.ok;leak+=v.leak;total+=v.total;tries+=v.tries
  worst=Math.min(worst,v.ok/v.total);peak=Math.max(peak,v.dup/v.total);publicMax=Math.max(publicMax,v.leak/v.total)
 }
 const gap=Math.max(0,publicMax-limit/100)
 const score=100*(.6*ok/total+.4*worst)-cost(g)*.6-tries/total*3
 return {dup,ok,leak,total,miss:total-dup-ok,worst,peak,publicMax,gap,tries,score,pass:!dup&&gap<1e-9}
}
function cmp(a,b){return a.v.peak-b.v.peak||a.v.gap-b.v.gap||b.v.score-a.v.score||cost(a.g)-cost(b.g)}
function unique(xs){return [...new Map(xs.map(x=>[x.join(),x])).values()]}
function climate(r,p){return p.map((v,i)=>clamp(Math.round(v+(r()-.48)*[32,38,20,18,26,30,40,40][i]),[67,75,42,35,50,78,90,96][i]))}
function init(seed,b,limit){
 let r=rng(seed),ref=profiles.map((p,i)=>world(p,seed+103*i))
 let pop=[baseline.slice()]
 while(pop.length<32)pop.push(change(r,pick(r,pop),b))
 return {seed,b,limit,gen:0,revision:0,innovation:0,ref,stress:[],archive:[],pop,history:[],champ:null,elite:[],pending:[],line:[],trials:0}
}
function evolve(S){
 let {b,seed,limit,ref,gen}=S,r=rng(seed+Math.imul(gen+1,87653))
 const anchors=S.elite.length?S.elite.slice(0,4):[baseline]
 let scenarios=[...S.stress.map(w=>w.p),...S.pending.map(a=>a.p).filter(Boolean)]
 while(scenarios.length<22)scenarios.push(climate(r,pick(r,[...profiles,...scenarios])))
 let red=unique(scenarios).map((p,i)=>{
  const w=world(p,seed+gen*79+i+5000)
  let risk=0
  for(let g of anchors){let t=test(g,w);risk+=(t.miss+t.dup*5+Math.max(0,t.leak-limit*t.total/100))/t.total}
  w.risk=risk/anchors.length;return w
 }).sort((a,b)=>b.risk-a.risk)
 const retained=[]
 for(let w of red)if(retained.length<5&&retained.every(v=>v.p.reduce((s,x,i)=>s+Math.abs(x-w.p[i]),0)>42))retained.push(w)
 S.stress=retained
 const lesson=S.revision?Array.from({length:3},(_,i)=>world(climate(r,pick(r,profiles)),seed+gen*11+200000+i,true)):[]
 const ws=[...ref,...retained,...lesson,...S.archive,...S.pending.filter(a=>a.p).map(a=>world(a.p,seed+gen+9942))]
 let candidates=[...S.pop,...S.pending.map(a=>a.g).filter(Boolean),baseline]
 if(S.innovation){
  candidates=candidates.map(g=>g.length===11?[...g,0,0]:g)
  for(const a of [1,2,3])candidates.push(...[...anchors,[1,0,0,0,2,0,0,0,0,0,0]].map(g=>[...g.slice(0,11),a,a]))
 }
 let pop=unique(candidates.filter(g=>cost(g)<=b))
 let ranked=pop.map(g=>({g,v:grade(g,ws,limit)})).sort(cmp)
 S.trials+=red.length*anchors.length+pop.length*ws.length
 if(S.phys)Physical.evolve(S,ranked,retained)
 const best=ranked[0]
 S.elite=ranked.slice(0,8).map(d=>d.g)
 S.champ=best.g;S.train=best.v;S.gen++
 const failures=retained.map(w=>({w,x:test(best.g,w)})).sort((a,b)=>b.x.dup-a.x.dup||b.x.miss-a.x.miss)
 if(failures.length)S.archive=[failures[0].w,...S.archive].slice(0,8)
 S.last=grade(best.g,ref,limit)
 S.history.push({...S.last,gen:S.gen,g:best.g})
 if(!S.line.length||best.g.join()!==S.line.at(-1).g.join())S.line.push({gen:S.gen,g:best.g})
 const children=S.elite.slice()
 for(let i=0;i<40;i++){
  const a=pick(r,S.elite),d=pick(r,i%5?S.elite:pop)
  let c=norm(a.map((x,k)=>r()<.68?x:d[k]))
  children.push(change(r,c,b))
 }
 S.pop=children;S.pending=[];S.count=pop.length;S.worlds=ws
}
function check(S,nonce){
 const r=rng(nonce),ws=Array.from({length:16},(_,i)=>world(climate(r,pick(r,profiles)),nonce+53*i,true))
 return {nonce,gen:S.gen,g:S.champ,ws,v:grade(S.champ,ws,S.limit),base:grade(baseline,ws,S.limit)}
}
return {rng,extended,labels,traits,actions,senses,weather,profiles,baseline,ranges,cost,grade,world,test,init,evolve,check,norm,cmp}
})()
