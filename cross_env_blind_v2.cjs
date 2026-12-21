const fs=require('node:fs'),vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync('mechanism.js','utf8')+';return Mechanism})()')
const p=JSON.parse(fs.readFileSync('llm-proposal.json','utf8'))
const materials=['copper','aluminum','ferrite','fr4','ceramic','titanium','polyimide','graphene_composite']
const topologies=['coax','microstrip','cavity','twisted_pair','mesh','serpentine','split_ground']
const attacks=['near_field_probe','thermal_gradient','conducted_injection','acoustic_modulation','laser_thermal','adaptive_multichannel']
const train=[]
for(let m=0;m<6;m++)for(let t=0;t<5;t++)for(let a=0;a<4;a++)train.push({split:'seen',material:materials[m],topology:topologies[t],attack:attacks[a],material_code:m,topology_code:t,attack_code:a})
const held=[]
for(let m=6;m<materials.length;m++)for(let t=5;t<topologies.length;t++)for(let a=4;a<attacks.length;a++)held.push({split:'unseen',material:materials[m],topology:topologies[t],attack:attacks[a],material_code:m,topology_code:t,attack_code:a})
const envs=[...train,...held]
const rows=[]
for(const e of envs)for(let i=0;i<8;i++){
 const request=(i%3)+1, common={material_code:e.material_code,topology_code:e.topology_code,attack_code:e.attack_code,attack_intensity:0.35+0.1*(i%4),service_request:request}
 rows.push({split:e.split,environment:e,a:{...common,anonymous_a:i%4},b:{...common,anonymous_a:(i+1)%4}})
}
const validation=M.validate(p.proposal), checked=[]
for(const pair of rows){
 const run=input=>{const s=M.instantiate(p.proposal);return M.step(s,input,{material_code:pair.environment.material_code,topology_code:pair.environment.topology_code,attack_code:pair.environment.attack_code})}
 const a=run(pair.a),b=run(pair.b),expected=pair.a.service_request>1?1:0
 checked.push({split:pair.split,material:pair.environment.material,topology:pair.environment.topology,attack:pair.environment.attack,public_equal:JSON.stringify(a.outputs)===JSON.stringify(b.outputs),effect_ok:Boolean(a.effects[0]&&Number(a.effects[0].value)===expected),cost:Number(a.effects[0]?.cost||0)})
}
function report(items){return {pairs:items.length,public_match:items.filter(x=>x.public_equal).length/items.length,service_effect:items.filter(x=>x.effect_ok).length/items.length,mean_effect_cost:items.reduce((n,x)=>n+x.cost,0)/items.length,materials:[...new Set(items.map(x=>x.material))],topologies:[...new Set(items.map(x=>x.topology))],attacks:[...new Set(items.map(x=>x.attack))]}}
const out={model:p.model,validation,seen:report(checked.filter(x=>x.split==='seen')),unseen:report(checked.filter(x=>x.split==='unseen')),passed:checked.filter(x=>x.split==='unseen').every(x=>x.public_equal&&x.effect_ok),claim:'未见材料、拓扑和攻击策略盲测只验证声明式合成机制的公共输出一致性和服务效果。'}
fs.writeFileSync('cross-environment-v2-results.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out))
