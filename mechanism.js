// Open mechanism language for the Archipelago defensive simulator.
// A proposal is data only. It cannot execute JavaScript, inspect hidden truth,
// access files, or change the judge. New component names and new topologies are allowed.
// The primitive expression algebra is deliberately small so every candidate is replayable.
const Mechanism=(()=>{
 const MAX={components:24,state:64,depth:12,connections:64,expr:400}
 const forbidden=/(__proto__|constructor|prototype|function|=>|eval|window|document|global|require|truth|secret|hidden)/i
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)
 const fail=(m)=>{throw new Error(m)}
 function walk(x,depth=0,n={v:0}){
  if(depth>MAX.depth)fail('表达式超过深度上限')
  n.v++;if(n.v>MAX.expr)fail('表达式节点过多')
  if(x===null||typeof x==='number'||typeof x==='boolean')return
  if(typeof x==='string'){if(forbidden.test(x))fail('表达式包含保留名称');return}
  if(Array.isArray(x)){x.forEach(v=>walk(v,depth+1,n));return}
  if(typeof x!=='object')fail('表达式不是数据')
  for(const k of Object.keys(x)){if(forbidden.test(k))fail('字段名包含保留名称');walk(x[k],depth+1,n)}
 }
 function val(x,ctx,depth=0){
  if(depth>MAX.depth)fail('表达式运行超过深度上限')
  if(x===null||typeof x==='number'||typeof x==='boolean')return x
  if(typeof x==='string')return x
  if(Array.isArray(x))return x.map(v=>val(v,ctx,depth+1))
  if(!x||typeof x!=='object')fail('无法计算表达式')
  if(own(x,'input'))return Number(ctx.inputs[x.input]??0)
  if(own(x,'state'))return Number(ctx.state[x.state]??0)
  if(own(x,'env'))return Number(ctx.env[x.env]??0)
  if(own(x,'literal'))return x.literal
  if(!own(x,'op'))fail('表达式缺少 op')
  const a=(x.args||[]).map(v=>val(v,ctx,depth+1)),op=x.op
  if(op==='add')return a.reduce((s,v)=>s+Number(v),0)
  if(op==='mul')return a.reduce((s,v)=>s*Number(v),1)
  if(op==='sub')return Number(a[0]||0)-Number(a[1]||0)
  if(op==='div')return Number(a[0]||0)/(Math.abs(Number(a[1]))<1e-9?1:Number(a[1]))
  if(op==='min')return Math.min(...a.map(Number))
  if(op==='max')return Math.max(...a.map(Number))
  if(op==='abs')return Math.abs(Number(a[0]||0))
  if(op==='clip')return Math.max(Number(a[1]??0),Math.min(Number(a[2]??1),Number(a[0]??0)))
  if(op==='gt')return Number(a[0])>Number(a[1])
  if(op==='ge')return Number(a[0])>=Number(a[1])
  if(op==='eq')return a[0]===a[1]
  if(op==='and')return a.every(Boolean)
  if(op==='or')return a.some(Boolean)
  if(op==='not')return !a[0]
  if(op==='if')return a[0]?a[1]:a[2]
  fail('未知表达式操作 '+op)
 }
 function validate(d){
  if(!d||typeof d!=='object'||Array.isArray(d))fail('方案必须是对象')
  walk(d)
  if(d.version!==1)fail('只支持 version 1')
  if(!Array.isArray(d.components)||!d.components.length||d.components.length>MAX.components)fail('components 数量不合法')
  if((d.connections||[]).length>MAX.connections)fail('connections 数量过多')
  const ids=new Set(),states=new Set(),outputs=new Set()
  for(const c of d.components){
   if(!c.id||!c.type||typeof c.id!=='string'||typeof c.type!=='string')fail('每个组件需要新的 id 和 type')
   if(ids.has(c.id))fail('组件 id 重复 '+c.id);ids.add(c.id)
   if(c.id.length>48||c.type.length>64)fail('组件名称过长')
   if(c.state){for(const [k,v] of Object.entries(c.state)){if(!/^[a-zA-Z][\w-]{0,31}$/.test(k)||typeof v!=='number'||!Number.isFinite(v))fail('state 初值不合法');states.add(c.id+'.'+k)}}
   for(const o of [...(c.outputs||[]),...Object.keys(c.emit||{})]){if(typeof o!=='string'||!/^[a-zA-Z][\w-]{0,31}$/.test(o))fail('输出名称不合法');outputs.add(c.id+'.'+o)}
   for(const e of Object.values(c.updates||{}))walk(e)
   for(const e of Object.values(c.emit||{}))walk(e)
   if(c.inputs&&(!Array.isArray(c.inputs)||c.inputs.some(x=>typeof x!=='string')))fail('inputs 必须是名称数组')
  }
  for(const x of (d.connections||[])){
   if(!x||typeof x.from!=='string'||typeof x.to!=='string')fail('连接必须有 from 和 to')
   if(!ids.has(x.from.split('.')[0])||!ids.has(x.to.split('.')[0]))fail('连接引用了未知组件')
  }
  if(d.constraints){walk(d.constraints);if(!Array.isArray(d.constraints))fail('constraints 必须是数组')}
  return {components:ids.size,states:states.size,outputs:outputs.size,connections:(d.connections||[]).length}
 }
 function instantiate(d){
  validate(d)
  const states={}
  for(const c of d.components)for(const [k,v] of Object.entries(c.state||{}))states[c.id+'.'+k]=v
  return {d,state:states,t:0,emissions:[]}
 }
 function step(instance,inputs,env={}){
  const d=instance.d,ctx={inputs:{...inputs},env:{...env},state:instance.state}
  const emitted={},next={...instance.state},effects=[]
  for(const c of d.components){
   for(const [k,e] of Object.entries(c.updates||{})){
    const key=c.id+'.'+k;next[key]=Number(val(e,ctx))
    if(!Number.isFinite(next[key])||Math.abs(next[key])>1e9)fail('状态越界 '+key)
   }
   for(const [k,e] of Object.entries(c.emit||{}))emitted[c.id+'.'+k]=val(e,{...ctx,state:next})
   for(const e of c.effects||[]){
    if(!e||typeof e.name!=='string'||!e.value)fail('effect 必须声明 name 和 value')
    effects.push({component:c.id,name:e.name,value:val(e.value,{...ctx,state:next}),cost:Number(e.cost||0)})
   }
  }
  instance.state=next;instance.t++;instance.emissions.push({t:instance.t,outputs:emitted,effects})
  return {outputs:emitted,effects,state:{...next},t:instance.t}
 }
 function audit(d,trace){
  validate(d)
  const bad=[]
  for(const x of trace||[]){if(x.inputs&&('truth' in x.inputs||'secret' in x.inputs||'hidden' in x.inputs))bad.push('输入包含隐藏真相');}
  return {valid:!bad.length,violations:bad,provenance:{version:1,components:d.components.map(c=>({id:c.id,type:c.type})),steps:(trace||[]).length}}
 }
 return {validate,instantiate,step,audit,eval:val}
})()
