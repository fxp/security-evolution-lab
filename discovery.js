const Discovery=(()=>{
 const proposal=[1,0,0,1,2,2,0,0,2,0,0]
 function reproduce(){
  const s=Lab.init(2718,9,5)
  for(let i=0;i<31;i++)Lab.evolve(s)
  const original=s.champ
  s.pending.push({g:proposal})
  Lab.evolve(s)
  const rows=[['固定基线',Lab.baseline],['第 31 代',original],['第 32 代 · 模型提案',s.champ]]
  for(let k=0;k<3;k++){
   const branch=structuredClone(s)
   branch.revision=k?33:0;branch.innovation=k===2?33:0
   for(let i=0;i<30;i++)Lab.evolve(branch)
   rows.push([['原世界继续','加入联合失效','再开放发送记录'][k],branch.champ])
  }
  const ws=Lab.check(s,913751).ws
  const trials=rows.map(([label,g])=>({label,g,fixed:Lab.grade(g,s.ref,5),shift:Lab.grade(g,ws,5)}))
  const events=ws.flatMap(w=>Lab.test(proposal,w,true).events)
  const duplicates=events.filter(x=>x.n===2)
  return {s,trials,duplicates:duplicates.length,blind:duplicates.filter(x=>x.blind&&x.act===2).length}
 }
 return {reproduce,proposal}
})()
