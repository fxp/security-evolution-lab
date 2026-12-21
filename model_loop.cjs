const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync(__dirname+'/mechanism.js','utf8')+';return Mechanism})()')
const model=process.env.ARCHIPELAGO_MODEL||'qwen3-vl:8b-ms'
const schema={version:1,name:'model_chosen_name',components:[{id:'model_chosen_id',type:'model_chosen_type',inputs:['anonymous_1','anonymous_2'],state:{state_name:0},updates:{state_name:{op:'add',args:[{state:'model_chosen_id.state_name'},{input:'anonymous_1'}]}},emit:{model_chosen_output:{state:'model_chosen_id.state_name'}},effects:[{name:'model_chosen_effect',value:{op:'if',args:[{op:'gt',args:[{input:'anonymous_2'},1]},{literal:0},{literal:1}]},cost:0.2}]}],connections:[],constraints:[{kind:'bounded_state',max:2}]}
const a=[],b=[];for(let i=0;i<128;i++){let x=i%4,y=(i*3)%4;a.push({anonymous_1:x,anonymous_2:y});b.push({anonymous_1:(x+1)%4,anonymous_2:y})}
function run(d,rows){const out=[];for(const row of rows){const s=M.instantiate(d);const r=M.step(s,row,{ambient:0});out.push(JSON.stringify(r.outputs))}return out}
function score(d){const A=run(d,a),B=run(d,b);return A.reduce((n,v,i)=>n+(v===B[i]?1:0),0)/A.length}
function extract(s){const a=s.indexOf('{'),b=s.lastIndexOf('}');if(a<0||b<=a)throw Error('模型没有返回 JSON');return JSON.parse(s.slice(a,b+1))}
function ask(prompt){const p=cp.spawnSync('ollama',['run',model],{input:prompt,encoding:'utf8',timeout:180000,maxBuffer:3*1024*1024});if(p.error)throw p.error;return extract(p.stdout||'')}
function makePrompt(previous,feedback){
 return `你是群岛里的机制设计者。你只看到匿名观察和任务结果。请生成一个新的声明式机制，让两条内部运行轨迹在公共输出上尽可能相似，同时保留一个可审计的服务效果。请自行发明组件 type、id、输出名和效果名。不要使用任何研究领域术语，只根据输入和公共输出完成任务。不要假设预先定义的构件或动作。只返回一个 JSON 对象。
表达式只能使用 input、state、env、literal、add、mul、sub、div、min、max、abs、clip、gt、ge、eq、and、or、not、if。禁止 JavaScript、文件、网络和脚本。组件最多 4 个，状态最多 8 个。
schema 结构提示
${JSON.stringify(schema)}
上一轮提案
${JSON.stringify(previous||null)}
匿名评估反馈
${JSON.stringify(feedback)}
只输出 JSON，不要输出解释。`
}
const generations=[],feedback={public_match:null,validation:null}
let previous=null,best=null
for(let gen=1;gen<=3;gen++){
 try{
  const proposal=ask(makePrompt(previous,feedback)),v=M.validate(proposal)
  const public_match=score(proposal)
  const entry={generation:gen,proposal,validation:v,public_match}
  generations.push(entry);feedback.public_match=public_match;feedback.validation='passed';previous=proposal
  if(!best||public_match>best.public_match)best=entry
 }catch(e){
  generations.push({generation:gen,error:String(e)});feedback.validation=String(e)
 }
}
const out={model,iterations:generations.length,generations,best,claim:'模型只收到匿名输入和公开评分。公共一致率是合成盲测指标。'}
fs.writeFileSync('llm-loop-results.json',JSON.stringify(out,null,2))
if(best)fs.writeFileSync('llm-proposal.json',JSON.stringify({model,valid:true,prompt_version:2,proposal:best.proposal,validation:best.validation,blind:{pairs:128,public_match:best.public_match},generations},null,2))
console.log(JSON.stringify({model,iterations:generations.length,best:best&&{generation:best.generation,public_match:best.public_match,components:best.validation.components}}))
