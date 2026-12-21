const fs=require('node:fs'),vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync('mechanism.js','utf8')+';return Mechanism})()')
const p=JSON.parse(fs.readFileSync('llm-proposal.json','utf8'))
const envs=['thermal-a','thermal-b','em-a','em-b'], pairs=[]
for(const environment of envs) for(let i=0;i<32;i++){
 const x=i%4, request=(i%3)+1
 pairs.push({environment,a:{anonymous_a:x,service_request:request},b:{anonymous_a:(x+1)%4,service_request:request}})
}
const validation=M.validate(p.proposal), rows=[]
for(const pair of pairs){
 const run=row=>{const s=M.instantiate(p.proposal);return M.step(s,row,{ambient:0,environment:pair.environment})}
 const a=run(pair.a), b=run(pair.b), expected=pair.a.service_request>1?1:0
 rows.push({environment:pair.environment,public_equal:JSON.stringify(a.outputs)===JSON.stringify(b.outputs),effect_ok:Boolean(a.effects[0]&&Number(a.effects[0].value)===expected),cost:Number(a.effects[0]?.cost||0)})
}
const mean=k=>rows.filter(x=>x[k]).length/rows.length
const out={model:p.model,validation,pairs:rows.length,environments:Object.fromEntries(envs.map(e=>{const r=rows.filter(x=>x.environment===e);return [e,{pairs:r.length,public_match:r.filter(x=>x.public_equal).length/r.length,service_effect:r.filter(x=>x.effect_ok).length/r.length}]})),public_match:mean('public_equal'),service_effect:mean('effect_ok'),mean_effect_cost:rows.reduce((a,b)=>a+b.cost,0)/rows.length,passed:mean('public_equal')===1&&mean('effect_ok')===1,claim:'跨环境盲测只验证声明式合成机制的公共输出一致性和服务效果。'}
fs.writeFileSync('cross-environment-blind-results.json',JSON.stringify(out,null,2)); console.log(JSON.stringify(out))
