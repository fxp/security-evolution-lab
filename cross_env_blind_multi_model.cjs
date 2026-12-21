const fs=require('node:fs'),vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync('mechanism.js','utf8')+';return Mechanism})()')
const proposal=JSON.parse(fs.readFileSync('llm-proposal.json','utf8'))
const repair=JSON.parse(fs.readFileSync('helics-all-environment-results.json','utf8'))
const materials=['copper','aluminum','ferrite','fr4','ceramic','titanium','polyimide','graphene_composite']
const topologies=['coax','microstrip','cavity','twisted_pair','mesh','serpentine','split_ground']
const attacks=['near_field_probe','thermal_gradient','conducted_injection','acoustic_modulation','laser_thermal','adaptive_multichannel']
const rows=[]
function add(split,m,t,a){for(let i=0;i<8;i++) rows.push({split,material:materials[m],topology:topologies[t],attack:attacks[a],material_code:m,topology_code:t,attack_code:a,a:{anonymous_a:i%4,service_request:(i%3)+1},b:{anonymous_a:(i+1)%4,service_request:(i%3)+1}})}
for(let m=0;m<6;m++)for(let t=0;t<5;t++)for(let a=0;a<4;a++)add('seen',m,t,a)
for(let m=6;m<8;m++)for(let t=0;t<5;t++)for(let a=0;a<4;a++)add('unseen_material',m,t,a)
for(let m=0;m<6;m++)for(let t=5;t<7;t++)for(let a=0;a<4;a++)add('unseen_topology',m,t,a)
for(let m=0;m<6;m++)for(let t=0;t<5;t++)for(let a=4;a<6;a++)add('unseen_attack',m,t,a)
for(let m=6;m<8;m++)for(let t=5;t<7;t++)for(let a=4;a<6;a++)add('unseen_joint',m,t,a)
const validation=M.validate(proposal.proposal), checked=[]
for(const pair of rows){
 const run=input=>{const s=M.instantiate(proposal.proposal);return M.step(s,input,{material_code:pair.material_code,topology_code:pair.topology_code,attack_code:pair.attack_code})}
 const a=run(pair.a),b=run(pair.b),expected=pair.a.service_request>1?1:0
 checked.push({split:pair.split,material:pair.material,topology:pair.topology,attack:pair.attack,public_equal:JSON.stringify(a.outputs)===JSON.stringify(b.outputs),effect_ok:Boolean(a.effects[0]&&Number(a.effects[0].value)===expected),cost:Number(a.effects[0]?.cost||0)})
}
function report(items){return {pairs:items.length,public_match:items.filter(x=>x.public_equal).length/items.length,service_effect:items.filter(x=>x.effect_ok).length/items.length,mean_effect_cost:items.reduce((n,x)=>n+x.cost,0)/items.length,materials:[...new Set(items.map(x=>x.material))],topologies:[...new Set(items.map(x=>x.topology))],attacks:[...new Set(items.map(x=>x.attack))]}}
const reports=Object.fromEntries([...new Set(checked.map(x=>x.split))].map(split=>[split,report(checked.filter(x=>x.split===split))]))
const unseen=checked.filter(x=>x.split.startsWith('unseen_'))
const out={model:proposal.model,validation,repair_cross_validation:{accepted:repair.rounds?.[0]?.repair?.accepted===true,models:repair.rounds?.[0]?.repair?.models||[],attempts:repair.rounds?.[0]?.repair?.attempts||[],consensus:repair.rounds?.[0]?.repair?.consensus||null},reports,unseen:{...report(unseen),splits:Object.fromEntries(Object.entries(reports).filter(([k])=>k.startsWith('unseen_')))},passed:unseen.every(x=>x.public_equal&&x.effect_ok),claim:'跨环境盲测覆盖独立未见材料、拓扑、攻击策略及三者联合组合。结果只验证声明式合成机制的公共输出一致性和服务效果，不能替代真实设备验证。'}
fs.writeFileSync('cross-environment-multi-model-results.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out))
