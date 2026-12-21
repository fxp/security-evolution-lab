const fs=require('node:fs'),vm=require('node:vm')
const M=vm.runInThisContext('(()=>{'+fs.readFileSync('mechanism.js','utf8')+';return Mechanism})()')
const p=JSON.parse(fs.readFileSync('llm-proposal.json','utf8'));if(!p.valid)throw Error('LLM proposal invalid')
function run(d, rows){const out=[];for(const row of rows){const s=M.instantiate(d);const r=M.step(s,row,{ambient:0});out.push(JSON.stringify(r.outputs))}return out}
const a=[],b=[];for(let i=0;i<128;i++){let x=i%4,y=(i*3)%4;a.push({anonymous_1:x,anonymous_2:y});b.push({anonymous_1:(x+1)%4,anonymous_2:y})}
const baseline={version:1,components:[{id:'reader',type:'baseline_reader',inputs:['anonymous_1'],emit:{public_trace:{input:'anonymous_1'}}}]}
const A=run(p.proposal,a),B=run(p.proposal,b),C=run(baseline,a),D=run(baseline,b)
const score=(x,y)=>x.reduce((n,v,i)=>n+(v===y[i]?1:0),0)/x.length
const out={model:p.model,pairs:a.length,baseline:{equal:score(C,D)},proposal:{equal:score(A,B)},validation:p.validation,claim:'测试只改变一个匿名输入。输出一致性是玩具指标，不代表现实隐私。'}
fs.writeFileSync('llm-blind-results.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out))
