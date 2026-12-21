const fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync(__dirname+'/mechanism.js','utf8')
const Mechanism=vm.runInThisContext('(()=>{'+src+';return Mechanism})()')
function rng(seed){let x=seed|0;return()=>((x=(x*1664525+1013904223)|0)>>>0)/2**32}
function world(seed,n=64){let r=rng(seed),a=[];for(let i=0;i<n;i++){let bg=Math.floor(r()*4),load=Math.floor(r()*4);a.push({inputs:{magnetic:bg+(i%2),thermal:load,ack:i%3?1:0,public_load:load},env:{ambient:bg}})}return a}
function run(d,rows,label){
 const out=[];for(const [i,x] of rows.entries()){const s=Mechanism.instantiate(d);const a=Mechanism.step(s,x.inputs,x.env);out.push({i,label,o:a.outputs,e:a.effects})}
 return out
}
function leakage(a,b){
 let equal=0,changed=0;for(let i=0;i<a.length;i++){let x=JSON.stringify(a[i].o),y=JSON.stringify(b[i].o);if(x===y)equal++;else changed++}
 return {equal,changed,indistinguishability:equal/a.length}
}
function candidate(name,coef){
 return {version:1,name,components:[{
  id:'adaptive_'+name,type:'invented_component_'+name,inputs:['magnetic','thermal','ack'],
  state:{phase:0},
  updates:{phase:{op:'clip',args:[{op:'add',args:[{state:'adaptive_'+name+'.phase'},{op:'mul',args:[{input:'thermal'},{literal:coef}]}]},-2,2]}},
  emit:{public_trace:{op:'add',args:[{op:'mul',args:[{input:'magnetic'},{literal:0}]},{state:'adaptive_'+name+'.phase'}]},
        service_hint:{op:'if',args:[{op:'gt',args:[{input:'ack'},0]},{literal:1},{literal:0}]}},
  effects:[{name:'novel_control_'+name,value:{op:'if',args:[{op:'gt',args:[{input:'thermal'},2]},{literal:0.5},{literal:1}]},cost:0.2}]
 }],connections:[],constraints:[{kind:'bounded_state',max:2}]}
}
function main(){
 const rows=world(2718),altered=rows.map(x=>({...x,inputs:{...x.inputs,magnetic:x.inputs.magnetic+1}}))
 const baseline={version:1,name:'direct_reader',components:[{id:'reader',type:'unknown_to_engine',inputs:['magnetic'],emit:{public_trace:{input:'magnetic'}}}],connections:[]}
 const designs=[baseline,...[.25,.5,.75,1,1.5].map((c,i)=>candidate('mechanism_'+i,c))]
 const results=designs.map(d=>{let v=Mechanism.validate(d),a=run(d,rows,'A'),b=run(d,altered,'B');return {name:d.name,validation:v,leakage:leakage(a,b),audit:Mechanism.audit(d,rows)}})
 const novel=results.slice(1).sort((x,y)=>y.leakage.indistinguishability-x.leakage.indistinguishability)[0]
 const proof={seed:2718,orders:rows.length,baseline:results[0],candidates:results.slice(1),selected:novel,example:designs[1],claim:'这些候选的 type、组件 id、输出名和 effect 名由提交数据产生。评估器只执行声明式表达式，不执行代码。'}
 fs.writeFileSync(__dirname+'/open-design-results.json',JSON.stringify(proof,null,2))
 console.log(JSON.stringify({baseline:results[0].leakage,candidates:results.slice(1).map(x=>[x.name,x.leakage]),selected:novel.name},null,2))
}
main()
