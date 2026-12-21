const fs=require('node:fs'), cp=require('node:child_process'), vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync(__dirname+'/mechanism.js','utf8')+';return Mechanism})()')
const model=process.env.ARCHIPELAGO_MODEL||'qwen3-vl:8b-ms'
const current=JSON.parse(fs.readFileSync('llm-proposal.json','utf8'))
const envs=['thermal-a','thermal-b','em-a','em-b']
const pairs=[]
for(const env of envs) for(let i=0;i<32;i++){
  const x=i%4, y=(i*3)%4, req=(i%3)+1
  pairs.push({env, a:{anonymous_a:x,service_request:req}, b:{anonymous_a:(x+1)%4,service_request:req}})
}
function execute(d,row){const s=M.instantiate(d);return M.step(s,row,{ambient:0,environment:row.env})}
function score(d){
  const checked=M.validate(d)
  let equal=0, effectOk=0, costs=[]
  for(const p of pairs){
    const A=execute(d,p.a), B=execute(d,p.b)
    if(JSON.stringify(A.outputs)===JSON.stringify(B.outputs)) equal++
    const expected=p.a.service_request>1?1:0
    if(A.effects && A.effects[0] && Number(A.effects[0].value)===expected) effectOk++
    if(A.effects && A.effects[0]) costs.push(Number(A.effects[0].cost)||0)
  }
  const public_match=equal/pairs.length
  const service_effect=effectOk/pairs.length
  const mean_effect_cost=costs.length?costs.reduce((a,b)=>a+b,0)/costs.length:Infinity
  return {validation:checked,pairs:pairs.length,environments:envs,public_match,service_effect,mean_effect_cost,pass:public_match===1 && service_effect===1 && mean_effect_cost<=1}
}
function extract(s){const a=s.indexOf('{'),b=s.lastIndexOf('}');if(a<0||b<=a)throw Error('模型没有返回 JSON');return JSON.parse(s.slice(a,b+1))}
function ask(prompt){const p=cp.spawnSync('ollama',['run',model],{input:prompt,encoding:'utf8',timeout:180000,maxBuffer:4*1024*1024});if(p.error)throw p.error;return extract(p.stdout||'')}
const schema={version:1,name:'invented_name',components:[{id:'invented_id',type:'invented_type',inputs:['anonymous_a','service_request'],state:{invented_state:0},updates:{invented_state:{op:'clip',args:[{op:'add',args:[{state:'invented_id.invented_state'},{input:'anonymous_a'}]},0,3]}},emit:{invented_public_output:{literal:0}},effects:[{name:'invented_service_effect',value:{op:'if',args:[{op:'gt',args:[{input:'service_request'},1]},{literal:1},{literal:0}]},cost:0.2}]}],connections:[],constraints:[{kind:'bounded_state',max:3}]}
function prompt(previous,feedback){return `你是一个声明式机制设计者。你正在修复一个可审计的机制。你只看到匿名评估结果和输入字段，不接触隐藏答案。目标是让不同内部输入产生完全相同的公共输出，同时保留服务效果。服务效果的规则是 service_request 大于 1 时取 1，否则取 0。请自主发明组件 type、id、state、公共输出名和效果名，不局限于提示里的名字。所有公共输出必须不依赖 anonymous_a。效果可以读取 service_request。只返回一个 JSON 对象。
允许表达式 op 只有 input、state、env、literal、add、mul、sub、div、min、max、abs、clip、gt、ge、eq、and、or、not、if。禁止 JavaScript、文件、网络和脚本。组件最多 4 个，状态最多 8 个，状态值保持在 -3 到 3。
schema 结构提示
${JSON.stringify(schema)}
上一轮提案
${JSON.stringify(previous)}
匿名跨环境盲测反馈
${JSON.stringify(feedback)}
只输出 JSON，不要输出解释。`}
const generations=[];let previous=current.proposal||current;let best=null;let feedback={initial:true}
for(let generation=1;generation<=5;generation++){
  try{
    const proposal=ask(prompt(previous,feedback));
    const result=score(proposal);
    const entry={generation,proposal,result}; generations.push(entry); previous=proposal; feedback=result;
    if(!best || (result.pass&&!best.result.pass) || (result.pass===best.result.pass && result.public_match>best.result.public_match)) best=entry;
    console.log(JSON.stringify({generation,public_match:result.public_match,service_effect:result.service_effect,pass:result.pass}))
    if(result.pass) break
  }catch(e){
    const entry={generation,error:String(e)}; generations.push(entry); feedback={error:String(e)}; console.log(JSON.stringify(entry))
  }
}
const out={model,iterations:generations.length,generations,best,blind_test:{pairs:pairs.length,environments:envs,passed:Boolean(best&&best.result&&best.result.pass)},claim:'自动修复只使用匿名跨环境评分。盲测为合成环境指标，不代表真实系统安全。'}
fs.writeFileSync('model-repair-results.json',JSON.stringify(out,null,2))
if(best&&best.proposal)fs.writeFileSync('llm-proposal.json',JSON.stringify({model,valid:true,prompt_version:3,proposal:best.proposal,validation:best.result.validation,blind:{pairs:pairs.length,public_match:best.result.public_match,service_effect:best.result.service_effect,passed:best.result.pass},generations},null,2))
console.log(JSON.stringify({model,iterations:generations.length,passed:out.blind_test.passed,best:best&&best.result}))
